package me.palmdevs.isocord.gateway

import java.nio.charset.StandardCharsets
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import okio.ByteString
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Unit tests for [GatewayInstance] state machine, expedited heartbeat guard, and multi-instance isolation. */
class GatewayInstanceTest {
  private class FakeHandle : GatewayTransport.Handle {
    val sent = mutableListOf<String>()
    var closedCode: Int? = null
    override fun send(text: String): Boolean {
      sent.add(text)
      return true
    }

    override fun close(code: Int, reason: String?) {
      closedCode = code
    }

    override fun cancel() {}
  }

  private class FakeTransport : GatewayTransport {
    val opened = mutableListOf<Pair<FakeHandle, GatewayTransport.Listener>>()
    override fun open(url: String, origin: String, listener: GatewayTransport.Listener): GatewayTransport.Handle {
      val handle = FakeHandle()
      opened.add(handle to listener)
      return handle
    }
  }

  private object StubParser : GatewayFrameParser {
    override fun peekEnvelope(utf8: ByteArray): EnvelopeInfo? {
      val text = utf8.toString(StandardCharsets.UTF_8)
      return when {
        text.contains("\"op\":10") -> EnvelopeInfo(10, false, 0, null, null, null, 41_250, false)
        text.contains("\"op\":9") -> EnvelopeInfo(9, false, 0, null, null, null, 0, text.contains("true"))
        text.contains("\"t\":\"READY\"") -> EnvelopeInfo(0, true, 1, "READY", "sid-1", "wss://resume", 0, false)
        text.contains("\"t\":\"RESUMED\"") -> EnvelopeInfo(0, true, 2, "RESUMED", null, null, 0, false)
        else -> null
      }
    }

    override fun chunkDispatch(utf8: ByteArray): Array<String> =
      arrayOf(
        """{"op":0,"s":1,"t":"ISOCORD_READY_START","d":{"session_id":"sid-1"}}""",
        """{"op":0,"s":1,"t":"ISOCORD_READY_COMPLETE","d":{}}""",
      )
  }

  private class FakeDelays {
    private val pending = mutableListOf<Pair<Long, CompletableDeferred<Unit>>>()
    suspend fun wait(ms: Long) {
      val gate = CompletableDeferred<Unit>()
      pending.add(ms to gate)
      gate.await()
    }

    fun triggerMatching(predicate: (Long) -> Boolean) {
      val ready = pending.filter { predicate(it.first) }
      pending.removeAll(ready)
      ready.forEach { it.second.complete(Unit) }
    }
  }

  private val noOpDecompressor = {
    object : FrameDecompressor {
      override fun decompressBytes(frame: ByteString): ByteArray = frame.toByteArray()
      override fun close() {}
    }
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun networkChangedDoesNotProbeWhileResuming() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val transport = FakeTransport()
    val delays = FakeDelays()
    val events = mutableListOf<Triple<Int, String, String>>()
    val gw =
      GatewayInstance(
        1,
        { id, kind, payload -> events.add(Triple(id, kind, payload)) },
        transport,
        StubParser,
        noOpDecompressor,
        scope,
        delayFn = delays::wait,
      )

    gw.connect("wss://gateway.discord.gg", "tok", true)
    val (firstHandle, firstListener) = transport.opened.single()

    gw.prepareIdentify("""{"op":2}""")
    firstListener.onMessage(firstHandle, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    firstListener.onMessage(firstHandle, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")

    // Drop connection -> reconnect -> enter RESUMING on HELLO.
    firstListener.onClosed(firstHandle, 1006, "drop")
    delays.triggerMatching { it <= 1_000L }
    assertEquals(2, transport.opened.size)
    val (secondHandle, secondListener) = transport.opened[1]
    secondListener.onMessage(secondHandle, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    assertTrue(secondHandle.sent.any { it.contains("\"op\":6") })
    val sentBeforeNetworkChange = secondHandle.sent.size

    // Network flaps while RESUMING: must NOT send expedited heartbeat or drop the socket.
    gw.networkChanged()
    delays.triggerMatching { it == 5_000L }
    assertEquals(sentBeforeNetworkChange, secondHandle.sent.size)
    assertEquals(null, secondHandle.closedCode)
    assertEquals(2, transport.opened.size)

    // Complete resume, then verify networkChanged DOES probe when CONNECTED.
    secondListener.onMessage(secondHandle, """{"op":0,"s":2,"t":"RESUMED","d":{}}""")
    gw.networkChanged()
    assertTrue(secondHandle.sent.size > sentBeforeNetworkChange)
    delays.triggerMatching { it == 5_000L }
    assertEquals(3, transport.opened.size)

    gw.destroy()
    scope.cancel()
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun multipleInstancesOperateIndependently() {
    val scope1 = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val scope2 = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val t1 = FakeTransport()
    val t2 = FakeTransport()
    val delays = FakeDelays()
    val events = mutableListOf<Triple<Int, String, String>>()
    val emit = { id: Int, kind: String, payload: String -> events.add(Triple(id, kind, payload)); Unit }

    val gw1 = GatewayInstance(1, emit, t1, StubParser, noOpDecompressor, scope1, delayFn = delays::wait)
    val gw2 = GatewayInstance(2, emit, t2, StubParser, noOpDecompressor, scope2, delayFn = delays::wait)
    gw1.connect("wss://g1", "tok1", true)
    gw2.connect("wss://g2", "tok2", false)

    t1.opened[0].second.onMessage(t1.opened[0].first, """{"op":10,"d":{"heartbeat_interval":40000}}""")
    t1.opened[0].second.onMessage(t1.opened[0].first, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")

    assertTrue(events.any { it.first == 1 && it.second == GatewayEventKind.STATE && it.third == GatewayStateWire.CONNECTED })
    assertFalse(events.any { it.first == 2 && it.second == GatewayEventKind.STATE && it.third == GatewayStateWire.CONNECTED })

    gw1.destroy()
    gw2.destroy()
    scope1.cancel()
    scope2.cancel()
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun invalidSessionAfterPauseClearsSessionAndWaitsToHeartbeatUntilIdentify() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val transport = FakeTransport()
    val delays = FakeDelays()
    val events = mutableListOf<Triple<Int, String, String>>()
    val gw =
      GatewayInstance(
        1,
        { id, kind, payload -> events.add(Triple(id, kind, payload)) },
        transport,
        StubParser,
        noOpDecompressor,
        scope,
        delayFn = delays::wait,
      )

    gw.connect("wss://gateway.discord.gg", "tok", true)
    val (h1, l1) = transport.opened[0]
    gw.prepareIdentify("""{"op":2}""")
    l1.onMessage(h1, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    l1.onMessage(h1, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")

    gw.pause(4000)
    gw.resumeFromPause()
    val (h2, l2) = transport.opened[1]
    l2.onMessage(h2, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    assertTrue(h2.sent.any { it.contains("\"op\":6") })

    // Server rejects resume -> native clears session and reconnects.
    l2.onMessage(h2, """{"op":9,"d":false}""")
    assertTrue(events.any { it.second == GatewayEventKind.SESSION_CLEARED })
    assertEquals(3, transport.opened.size)
    val (h3, l3) = transport.opened[2]

    // HELLO arrives: native requests IDENTIFY and must NOT start heartbeat timer yet.
    l3.onMessage(h3, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    assertTrue(events.any { it.second == GatewayEventKind.NEED_IDENTIFY })
    delays.triggerMatching { it <= 41_250L }
    assertTrue(h3.sent.isEmpty())

    // Once JS sends IDENTIFY, heartbeat starts.
    gw.sendIdentify("""{"op":2,"d":{}}""")
    assertEquals(1, h3.sent.size)
    assertTrue(h3.sent[0].contains("\"op\":2"))
    delays.triggerMatching { it <= 41_250L }
    assertTrue(h3.sent.any { it.contains("\"op\":40") })

    gw.destroy()
    scope.cancel()
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun sendDropsPayloadsUntilConnected() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val transport = FakeTransport()
    val delays = FakeDelays()
    val gw = GatewayInstance(1, { _, _, _ -> }, transport, StubParser, noOpDecompressor, scope, delayFn = delays::wait)

    assertFalse(gw.send("""{"op":3}"""))
    gw.connect("wss://gateway.discord.gg", "tok", true)
    val (handle, listener) = transport.opened.single()

    // Dropped in CONNECTING and IDENTIFYING.
    assertFalse(gw.send("""{"op":3}"""))
    listener.onMessage(handle, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    gw.sendIdentify("""{"op":2,"d":{}}""")
    assertFalse(gw.send("""{"op":3}"""))

    // Accepted once CONNECTED.
    listener.onMessage(handle, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")
    assertTrue(gw.send("""{"op":3}"""))
    assertTrue(handle.sent.any { it == """{"op":3}""" })

    // Dropped again once paused.
    gw.pause(4000)
    assertFalse(gw.send("""{"op":3}"""))

    gw.destroy()
    scope.cancel()
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun overlappingNetworkChangedCancelsPriorExpeditedProbe() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val transport = FakeTransport()
    val delays = FakeDelays()
    val gw = GatewayInstance(1, { _, _, _ -> }, transport, StubParser, noOpDecompressor, scope, delayFn = delays::wait)

    gw.connect("wss://gateway.discord.gg", "tok", true)
    val (h1, l1) = transport.opened.single()
    gw.prepareIdentify("""{"op":2}""")
    l1.onMessage(h1, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    l1.onMessage(h1, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")

    // Second networkChanged supersedes the first expedited probe.
    gw.networkChanged()
    gw.networkChanged()
    delays.triggerMatching { it == 5_000L }
    // Only the live second expedited timer remains; completing it reconnects once (no premature drop before it).
    assertEquals(2, transport.opened.size)

    gw.destroy()
    scope.cancel()
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun fatalCloseStopsReconnectAndNotAuthenticatedClearsSession() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val transport = FakeTransport()
    val delays = FakeDelays()
    val events = mutableListOf<Triple<Int, String, String>>()
    val gw =
      GatewayInstance(
        1,
        { id, kind, payload -> events.add(Triple(id, kind, payload)) },
        transport,
        StubParser,
        noOpDecompressor,
        scope,
        delayFn = delays::wait,
      )

    gw.connect("wss://gateway.discord.gg", "tok", true)
    val (h1, l1) = transport.opened[0]
    gw.prepareIdentify("""{"op":2}""")
    l1.onMessage(h1, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    l1.onMessage(h1, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")

    // Close 4003 clears the session so reconnects do not loop RESUME.
    l1.onClosed(h1, 4003, "Not authenticated.")
    assertTrue(events.any { it.second == GatewayEventKind.SESSION_CLEARED })
    delays.triggerMatching { it <= 1_000L }
    assertEquals(2, transport.opened.size)

    // Close 4014 (FATAL) stops reconnecting without emitting AUTH_FAILED.
    val (h2, l2) = transport.opened[1]
    l2.onClosed(h2, 4014, "Disallowed intents.")
    delays.triggerMatching { true }
    assertEquals(2, transport.opened.size)
    assertFalse(events.any { it.second == GatewayEventKind.AUTH_FAILED })

    gw.destroy()
    scope.cancel()
  }

  @OptIn(ExperimentalCoroutinesApi::class)
  @Test
  fun resumedEmitsConnectedStateBeforeDispatch() {
    val scope = CoroutineScope(SupervisorJob() + Dispatchers.Unconfined)
    val transport = FakeTransport()
    val delays = FakeDelays()
    val events = mutableListOf<Triple<Int, String, String>>()
    val gw =
      GatewayInstance(
        1,
        { id, kind, payload -> events.add(Triple(id, kind, payload)) },
        transport,
        StubParser,
        noOpDecompressor,
        scope,
        delayFn = delays::wait,
      )

    gw.connect("wss://gateway.discord.gg", "tok", true)
    val (h1, l1) = transport.opened[0]
    gw.prepareIdentify("""{"op":2}""")
    l1.onMessage(h1, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    l1.onMessage(h1, """{"op":0,"s":1,"t":"READY","d":{"session_id":"sid-1"}}""")

    l1.onClosed(h1, 1006, "Drop")
    delays.triggerMatching { it <= 1_000L }
    val (h2, l2) = transport.opened[1]
    events.clear()
    l2.onMessage(h2, """{"op":10,"d":{"heartbeat_interval":41250}}""")
    l2.onMessage(h2, """{"op":0,"s":2,"t":"RESUMED","d":{}}""")

    val connectedIndex = events.indexOfFirst { it.second == GatewayEventKind.STATE && it.third == GatewayStateWire.CONNECTED }
    val resumedIndex = events.indexOfFirst { it.second == GatewayEventKind.DISPATCH && it.third.contains("RESUMED") }
    assertTrue(connectedIndex >= 0)
    assertTrue(resumedIndex > connectedIndex)

    gw.destroy()
    scope.cancel()
  }
}
