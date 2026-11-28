package com.margelo.nitro.isocord

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicInteger
import me.palmdevs.isocord.gateway.GatewayInstance

/**
 * Multi-instance native gateway transport (src/native/specs/IsocordGateway.nitro.ts).
 * Each handle id maps to an independent [GatewayInstance] with zstd decompression, QoS heartbeats,
 * resume handling, and off-thread C++ yyjson READY chunking.
 */
@DoNotStrip
@Keep
class HybridIsocordGateway : HybridIsocordGatewaySpec() {
  private val nextId = AtomicInteger(1)
  private val instances = ConcurrentHashMap<Int, GatewayInstance>()
  private val listeners = CopyOnWriteArrayList<(Double, String, String) -> Unit>()

  private fun emit(id: Int, kind: String, payload: String) {
    val handle = id.toDouble()
    for (listener in listeners) listener(handle, kind, payload)
  }

  override fun create(): Double {
    val id = nextId.getAndIncrement()
    instances[id] = GatewayInstance(id, ::emit)
    return id.toDouble()
  }

  override fun destroy(id: Double) {
    instances.remove(id.toInt())?.destroy()
  }

  override fun connect(id: Double, url: String, token: String, active: Boolean) {
    instances[id.toInt()]?.connect(url, token, active)
  }

  override fun pause(id: Double, closeCode: Double) {
    instances[id.toInt()]?.pause(closeCode.toInt())
  }

  override fun resumeFromPause(id: Double) {
    instances[id.toInt()]?.resumeFromPause()
  }

  override fun close(id: Double, closeCode: Double) {
    instances[id.toInt()]?.close(closeCode.toInt())
  }

  override fun send(id: Double, payload: String): Boolean =
    instances[id.toInt()]?.send(payload) ?: false

  override fun prepareIdentify(id: Double, payload: String): Boolean =
    instances[id.toInt()]?.prepareIdentify(payload) ?: false

  override fun sendIdentify(id: Double, payload: String) {
    instances[id.toInt()]?.sendIdentify(payload)
  }

  override fun setActive(id: Double, active: Boolean) {
    instances[id.toInt()]?.setActive(active)
  }

  override fun networkChanged(id: Double) {
    instances[id.toInt()]?.networkChanged()
  }

  override fun onGatewayEvent(listener: (id: Double, kind: String, payload: String) -> Unit): () -> Unit {
    listeners.add(listener)
    return { listeners.remove(listener) }
  }

  override fun dispose() {
    instances.values.forEach { it.destroy() }
    instances.clear()
    listeners.clear()
    super.dispose()
  }
}
