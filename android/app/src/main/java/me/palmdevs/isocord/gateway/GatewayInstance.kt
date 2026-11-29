package me.palmdevs.isocord.gateway

import android.util.Log
import java.nio.charset.StandardCharsets
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.random.Random
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import me.palmdevs.isocord.compression.ZstdStream
import me.palmdevs.isocord.core.Perf
import me.palmdevs.isocord.network.Discord
import me.palmdevs.isocord.network.GatewayClose
import me.palmdevs.isocord.network.GatewayConfig
import me.palmdevs.isocord.network.GatewayOp
import me.palmdevs.isocord.network.IsocordNetwork
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonObject

private const val TAG = "IsocordGateway"

/** Connection states emitted to JS (`GatewaySocket`). */
object GatewayStateWire {
  const val DISCONNECTED = "disconnected"
  const val CONNECTING = "connecting"
  const val IDENTIFYING = "identifying"
  const val RESUMING = "resuming"
  const val CONNECTED = "connected"
}

/** Event kinds sent over `IsocordGateway.onGatewayEvent`. */
object GatewayEventKind {
  const val STATE = "state"
  const val DISPATCH = "dispatch"
  const val AUTH_FAILED = "authFailed"
  const val NEED_IDENTIFY = "needIdentify"
  const val SESSION_CLEARED = "sessionCleared"
  const val READY_BYTES = "readyBytes"
  const val HELLO = "hello"
  const val RECONNECTING = "reconnecting"
  const val CLOSED = "closed"
}

/** Minimal socket abstraction so [GatewayInstance] can run against OkHttp or a fake in unit tests. */
interface GatewayTransport {
  fun open(url: String, origin: String, listener: Listener): Handle

  interface Handle {
    fun send(text: String): Boolean
    fun close(code: Int, reason: String? = null)
    fun cancel()
  }

  interface Listener {
    fun onMessage(handle: Handle, text: String)
    fun onMessage(handle: Handle, bytes: ByteString)
    fun onClosing(handle: Handle, code: Int, reason: String)
    fun onClosed(handle: Handle, code: Int, reason: String)
    fun onFailure(handle: Handle, t: Throwable)
  }
}

/** Default OkHttp transport using the shared [IsocordNetwork.gatewayClient]. */
object OkHttpGatewayTransport : GatewayTransport {
  override fun open(url: String, origin: String, listener: GatewayTransport.Listener): GatewayTransport.Handle {
    lateinit var handle: OkHttpHandle
    val request = Request.Builder().url(url).header("Origin", origin).build()
    val ws =
      IsocordNetwork.gatewayClient.newWebSocket(
        request,
        object : WebSocketListener() {
          override fun onMessage(webSocket: WebSocket, text: String) = listener.onMessage(handle, text)

          override fun onMessage(webSocket: WebSocket, bytes: ByteString) = listener.onMessage(handle, bytes)

          override fun onClosing(webSocket: WebSocket, code: Int, reason: String) = listener.onClosing(handle, code, reason)

          override fun onClosed(webSocket: WebSocket, code: Int, reason: String) = listener.onClosed(handle, code, reason)

          override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) = listener.onFailure(handle, t)
        },
      )
    handle = OkHttpHandle(ws)
    return handle
  }

  private class OkHttpHandle(private val ws: WebSocket) : GatewayTransport.Handle {
    override fun send(text: String) = ws.send(text)
    override fun close(code: Int, reason: String?) {
      ws.close(code, reason)
    }

    override fun cancel() = ws.cancel()
  }
}

/** Minimal frame decompressor abstraction so JVM unit tests avoid loading Android JNI libraries. */
interface FrameDecompressor : AutoCloseable {
  fun decompressBytes(frame: ByteString): ByteArray
}

private class ZstdFrameDecompressor : FrameDecompressor {
  private val stream = ZstdStream()
  override fun decompressBytes(frame: ByteString): ByteArray = stream.decompressBytes(frame)
  override fun close() = stream.close()
}

/**
 * One foreground gateway connection: zstd-stream decompression, QoS heartbeats, resume, backoff,
 * and off-thread READY/READY_SUPPLEMENTAL chunking.
 */
class GatewayInstance(
  val id: Int,
  private val emit: (id: Int, kind: String, payload: String) -> Unit,
  private val transport: GatewayTransport = OkHttpGatewayTransport,
  private val parser: GatewayFrameParser = ReadyChunker,
  private val decompressorFactory: () -> FrameDecompressor = { ZstdFrameDecompressor() },
  @OptIn(ExperimentalCoroutinesApi::class)
  private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(1)),
  private val clockNs: () -> Long = System::nanoTime,
  private val delayFn: suspend (Long) -> Unit = { delay(it) },
) {
  private var token: String = ""
  private var baseUrl: String = Discord.GATEWAY_URL
  private var active: Boolean = true
  @Volatile private var paused: Boolean = false
  private val closed = AtomicBoolean(false)

  @Volatile private var state: String = GatewayStateWire.DISCONNECTED
  @Volatile private var socket: GatewayTransport.Handle? = null
  private var decompressor: FrameDecompressor? = null
  private var sessionId: String? = null
  private var resumeUrl: String? = null
  private var seq: Long = 0L
  private var backoffMs: Long = GatewayConfig.MIN_BACKOFF_MS
  private var heartbeatIntervalMs: Long = 0L
  private var heartbeatAcked: Boolean = true
  private var openedNs: Long = 0L
  private var firstFrame: Boolean = false

  /** Prepared IDENTIFY waiting for HELLO, or sent immediately if HELLO waited on it. */
  private var preparedIdentify: String? = null
  private var awaitingIdentify: Boolean = false

  private var heartbeatJob: Job? = null
  private var reconnectJob: Job? = null
  private var expeditedJob: Job? = null

  private val inbox = Channel<suspend () -> Unit>(Channel.UNLIMITED)

  init {
    scope.launch { for (task in inbox) task() }
  }

  fun connect(url: String, authToken: String, isActive: Boolean) {
    closed.set(false)
    inbox.trySend {
      baseUrl = url
      token = authToken
      active = isActive
      paused = false
      open()
    }
  }

  fun pause(closeCode: Int) {
    inbox.trySend {
      if (closed.get() || paused) return@trySend
      Log.i(TAG, "Pausing gateway (state=$state)")
      paused = true
      teardown(closeCode)
      setState(GatewayStateWire.DISCONNECTED)
    }
  }

  fun resumeFromPause() {
    inbox.trySend {
      if (closed.get() || !paused) return@trySend
      Log.i(TAG, "Resuming gateway from pause (hasSession=${sessionId != null})")
      paused = false
      backoffMs = GatewayConfig.MIN_BACKOFF_MS
      open()
    }
  }

  fun close(closeCode: Int) {
    closed.set(true)
    inbox.trySend {
      teardown(closeCode)
      sessionId = null
      resumeUrl = null
      seq = 0L
      setState(GatewayStateWire.DISCONNECTED)
    }
  }

  fun destroy() {
    closed.set(true)
    inbox.trySend {
      teardown(GatewayClose.NORMAL)
      inbox.close()
      scope.cancel()
    }
  }

  fun send(payload: String): Boolean {
    if (closed.get() || paused || state != GatewayStateWire.CONNECTED) {
      Log.w(TAG, "Dropping outbound frame (closed=${closed.get()}, paused=$paused, state=$state)")
      return false
    }
    return socket?.send(payload) ?: false
  }

  fun prepareIdentify(payload: String): Boolean {
    if (closed.get()) return false
    inbox.trySend {
      if (closed.get() || sessionId != null) return@trySend
      if (awaitingIdentify) {
        awaitingIdentify = false
        seq = 0L
        setState(GatewayStateWire.IDENTIFYING)
        socket?.send(payload)
        startHeartbeat(heartbeatIntervalMs)
        Log.i(TAG, "IDENTIFY sent on prepare, HELLO came first")
      } else if (state == GatewayStateWire.CONNECTING) {
        preparedIdentify = payload
      }
    }
    return true
  }

  fun sendIdentify(payload: String) {
    inbox.trySend {
      if (closed.get() || state != GatewayStateWire.CONNECTING || sessionId != null) return@trySend
      awaitingIdentify = false
      preparedIdentify = null
      seq = 0L
      setState(GatewayStateWire.IDENTIFYING)
      socket?.send(payload)
      startHeartbeat(heartbeatIntervalMs)
    }
  }

  fun setActive(isActive: Boolean) {
    inbox.trySend { active = isActive }
  }

  /** Checks the socket after a network change, only probing when already CONNECTED. */
  fun networkChanged() {
    inbox.trySend {
      if (closed.get() || paused) return@trySend
      backoffMs = GatewayConfig.MIN_BACKOFF_MS
      if (reconnectJob != null) {
        reconnectJob?.cancel()
        reconnectJob = null
        open()
        return@trySend
      }
      // Never probe mid-handshake or mid-resume: dropping a RESUME mid-flight risks killing the session.
      if (state != GatewayStateWire.CONNECTED) return@trySend
      sendHeartbeat()
      scheduleHeartbeat(heartbeatIntervalMs)
      expeditedJob?.cancel()
      lateinit var self: Job
      self =
        scope.launch {
          delayFn(GatewayConfig.EXPEDITED_ACK_MS)
          if (!isActive) return@launch
          inbox.trySend {
            if (
              expeditedJob !== self ||
              closed.get() ||
              paused ||
              heartbeatAcked ||
              state != GatewayStateWire.CONNECTED
            )
              return@trySend
            expeditedJob = null
            Log.w(TAG, "Expedited heartbeat not acknowledged, reconnecting")
            reconnect()
          }
        }
      expeditedJob = self
    }
  }

  private fun open() {
    teardown(null)
    val targetBase = (if (sessionId != null) resumeUrl else null) ?: baseUrl
    val url = "$targetBase/?encoding=json&v=${Discord.API_VERSION}&compress=zstd-stream"
    val stream = decompressorFactory()
    decompressor = stream
    openedNs = clockNs()
    firstFrame = false
    preparedIdentify = null
    awaitingIdentify = false
    setState(GatewayStateWire.CONNECTING)

    socket =
      transport.open(
        url,
        Discord.WEBSOCKET_ORIGIN,
        object : GatewayTransport.Listener {
          override fun onMessage(handle: GatewayTransport.Handle, text: String) {
            inbox.trySend {
              if (handle !== socket || closed.get()) return@trySend
              handlePayloadBytes(text.toByteArray(StandardCharsets.UTF_8))
            }
          }

          override fun onMessage(handle: GatewayTransport.Handle, bytes: ByteString) {
            inbox.trySend {
              if (handle !== socket || closed.get()) return@trySend
              val utf8 =
                try {
                  stream.decompressBytes(bytes)
                } catch (e: Exception) {
                  Log.w(TAG, "zstd decompress failed: ${e.javaClass.simpleName}")
                  reconnect()
                  return@trySend
                }
              if (utf8.isNotEmpty()) handlePayloadBytes(utf8)
            }
          }

          override fun onClosing(handle: GatewayTransport.Handle, code: Int, reason: String) {
            handle.close(code, null)
          }

          override fun onClosed(handle: GatewayTransport.Handle, code: Int, reason: String) {
            inbox.trySend {
              if (handle === socket) handleClose(code, reason)
            }
          }

          override fun onFailure(handle: GatewayTransport.Handle, t: Throwable) {
            inbox.trySend {
              if (handle === socket) {
                Log.w(TAG, "Socket failure: ${t.javaClass.simpleName}")
                handleClose(GatewayClose.ABNORMAL, t.message ?: "")
              }
            }
          }
        },
      )
  }

  private fun handlePayloadBytes(utf8: ByteArray) {
    if (!firstFrame) {
      firstFrame = true
      val waitedNs = clockNs() - openedNs
      if (Perf.recording) Perf.record("gateway:hello received", openedNs, waitedNs)
      emit(id, GatewayEventKind.HELLO, (waitedNs / 1_000_000L).toString())
    }
    val env = parser.peekEnvelope(utf8)
    if (env == null) {
      Log.w(TAG, "Malformed gateway JSON (${utf8.size} bytes)")
      return
    }
    when (env.op) {
      GatewayOp.HELLO -> onHello(env.heartbeatInterval)
      GatewayOp.DISPATCH -> onDispatch(env, utf8)
      GatewayOp.HEARTBEAT -> sendHeartbeat()
      GatewayOp.HEARTBEAT_ACK -> heartbeatAcked = true
      GatewayOp.RECONNECT -> {
        Log.i(TAG, "Server asked to reconnect")
        reconnect()
      }
      GatewayOp.INVALID_SESSION -> {
        Log.w(TAG, "Invalid session, resumable: ${env.resumable}")
        if (!env.resumable) clearSession()
        reconnect()
      }
    }
  }

  private fun onHello(intervalMs: Long) {
    heartbeatIntervalMs = intervalMs
    val sid = sessionId
    if (sid != null) {
      setState(GatewayStateWire.RESUMING)
      val payload =
        buildJsonObject {
          put("op", GatewayOp.RESUME)
          putJsonObject("d") {
            put("token", token)
            put("session_id", sid)
            put("seq", seq)
          }
        }.toString()
      socket?.send(payload)
      startHeartbeat(intervalMs)
      return
    }
    val prepared = preparedIdentify
    if (prepared != null) {
      preparedIdentify = null
      seq = 0L
      setState(GatewayStateWire.IDENTIFYING)
      socket?.send(prepared)
      startHeartbeat(intervalMs)
      Log.i(TAG, "IDENTIFY sent natively on HELLO")
    } else {
      awaitingIdentify = true
      emit(id, GatewayEventKind.NEED_IDENTIFY, "")
    }
  }

  private fun onDispatch(env: EnvelopeInfo, utf8: ByteArray) {
    if (env.hasS) seq = env.s
    val type = env.t ?: return
    if (type == "READY") {
      env.sessionId?.let { sessionId = it }
      env.resumeUrl?.let { resumeUrl = it }
      backoffMs = GatewayConfig.MIN_BACKOFF_MS
      emit(id, GatewayEventKind.READY_BYTES, utf8.size.toString())
      val chunks = parser.chunkDispatch(utf8)
      if (chunks.isEmpty()) Log.w(TAG, "READY chunking produced 0 frames")
      for (chunk in chunks) {
        emit(id, GatewayEventKind.DISPATCH, chunk)
      }
      setState(GatewayStateWire.CONNECTED)
      return
    }
    if (type == "READY_SUPPLEMENTAL") {
      val chunks = parser.chunkDispatch(utf8)
      if (chunks.isEmpty()) Log.w(TAG, "READY_SUPPLEMENTAL chunking produced 0 frames")
      for (chunk in chunks) {
        emit(id, GatewayEventKind.DISPATCH, chunk)
      }
      return
    }
    if (type == "RESUMED") {
      backoffMs = GatewayConfig.MIN_BACKOFF_MS
      // Emit CONNECTED before RESUMED so JS dispatch listeners see `gateway.state === 'connected'`.
      setState(GatewayStateWire.CONNECTED)
    }
    emit(id, GatewayEventKind.DISPATCH, utf8.toString(StandardCharsets.UTF_8))
  }

  private fun startHeartbeat(intervalMs: Long) {
    heartbeatIntervalMs = intervalMs
    heartbeatAcked = true
    scheduleHeartbeat((intervalMs * Random.nextDouble()).toLong())
  }

  private fun scheduleHeartbeat(delayMs: Long) {
    heartbeatJob?.cancel()
    lateinit var self: Job
    self =
      scope.launch {
        delayFn(delayMs)
        if (!isActive) return@launch
        inbox.trySend {
          if (
            heartbeatJob !== self ||
            closed.get() ||
            paused ||
            socket == null ||
            state == GatewayStateWire.CONNECTING ||
            state == GatewayStateWire.DISCONNECTED
          )
            return@trySend
          if (!heartbeatAcked) {
            Log.w(TAG, "Heartbeat not acknowledged, reconnecting")
            reconnect()
            return@trySend
          }
          sendHeartbeat()
          scheduleHeartbeat(heartbeatIntervalMs)
        }
      }
    heartbeatJob = self
  }

  private fun sendHeartbeat() {
    heartbeatAcked = false
    val frame =
      buildJsonObject {
        put("op", GatewayOp.QOS_HEARTBEAT)
        putJsonObject("d") {
          put("seq", if (seq > 0L) JsonPrimitive(seq) else JsonNull)
          putJsonObject("qos") {
            put("ver", GatewayConfig.QOS_VERSION)
            put("active", active)
            put("reasons", buildJsonArray { if (active) add(JsonPrimitive("foregrounded")) })
          }
        }
      }.toString()
    socket?.send(frame)
  }

  private fun handleClose(code: Int, reason: String) {
    teardown(null)
    emit(id, GatewayEventKind.CLOSED, if (reason.isEmpty()) "$code" else "$code $reason")
    if (closed.get() || paused) return
    if (code == GatewayClose.AUTHENTICATION_FAILED) {
      closed.set(true)
      setState(GatewayStateWire.DISCONNECTED)
      emit(id, GatewayEventKind.AUTH_FAILED, "")
      return
    }
    if (code in GatewayClose.FATAL) {
      Log.w(TAG, "Closed for good: $code")
      closed.set(true)
      setState(GatewayStateWire.DISCONNECTED)
      return
    }
    if (
      code == GatewayClose.INVALID_SEQ ||
      code == GatewayClose.SESSION_TIMED_OUT ||
      code == GatewayClose.NOT_AUTHENTICATED ||
      code == GatewayClose.ALREADY_AUTHENTICATED
    ) {
      clearSession()
    }
    setState(GatewayStateWire.DISCONNECTED)
    val delayMs = (backoffMs * (0.5 + Random.nextDouble() / 2.0)).toLong()
    backoffMs = minOf(backoffMs * 2L, GatewayConfig.MAX_BACKOFF_MS)
    emit(id, GatewayEventKind.RECONNECTING, delayMs.toString())
    reconnectJob?.cancel()
    lateinit var self: Job
    self =
      scope.launch {
        delayFn(delayMs)
        if (!isActive) return@launch
        inbox.trySend {
          if (reconnectJob !== self) return@trySend
          reconnectJob = null
          if (!closed.get() && !paused) open()
        }
      }
    reconnectJob = self
  }

  private fun reconnect() {
    teardown(GatewayClose.RESUMABLE)
    if (!closed.get() && !paused) open()
  }

  private fun teardown(closeCode: Int?) {
    heartbeatJob?.cancel()
    reconnectJob?.cancel()
    expeditedJob?.cancel()
    heartbeatJob = null
    reconnectJob = null
    expeditedJob = null
    preparedIdentify = null
    awaitingIdentify = false
    val current = socket
    socket = null
    decompressor?.close()
    decompressor = null
    if (current != null && closeCode != null) current.close(closeCode, null)
  }

  private fun clearSession() {
    if (sessionId == null && resumeUrl == null) return
    sessionId = null
    resumeUrl = null
    emit(id, GatewayEventKind.SESSION_CLEARED, "")
  }

  private fun setState(next: String) {
    if (state == next) return
    state = next
    emit(id, GatewayEventKind.STATE, next)
  }
}
