package me.palmdevs.isocord.gateway

import androidx.annotation.Keep

/** Metadata extracted from a gateway frame without allocating a JSON tree in Kotlin. */
@Keep
class EnvelopeInfo @Keep constructor(
  val op: Int,
  val hasS: Boolean,
  val s: Long,
  val t: String?,
  val sessionId: String?,
  val resumeUrl: String?,
  val heartbeatInterval: Long,
  val resumable: Boolean,
)

/** Abstraction over native yyjson parsing so gateway state machine tests run on the JVM. */
interface GatewayFrameParser {
  fun peekEnvelope(utf8: ByteArray): EnvelopeInfo?
  fun chunkDispatch(utf8: ByteArray): Array<String>
}

/** Native yyjson parser and READY/READY_SUPPLEMENTAL chunker (`libisocord_gateway.so`). */
object ReadyChunker : GatewayFrameParser {
  /** Target byte ceiling per emitted dispatch slice. */
  const val MAX_CHUNK_BYTES = 40_000

  init {
    System.loadLibrary("isocord_gateway")
  }

  override fun peekEnvelope(utf8: ByteArray): EnvelopeInfo? = nativePeekEnvelope(utf8)

  override fun chunkDispatch(utf8: ByteArray): Array<String> = nativeChunkDispatch(utf8, MAX_CHUNK_BYTES)

  @JvmStatic private external fun nativePeekEnvelope(utf8: ByteArray): EnvelopeInfo?

  @JvmStatic private external fun nativeChunkDispatch(utf8: ByteArray, maxChunkBytes: Int): Array<String>
}
