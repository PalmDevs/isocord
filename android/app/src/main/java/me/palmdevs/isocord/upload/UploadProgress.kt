package me.palmdevs.isocord.upload

import androidx.compose.runtime.mutableStateMapOf
import java.util.concurrent.ConcurrentHashMap

/**
 * How far each upload is, for the progress drawn over a pending message's files. Read by the tile that draws it, so
 * progress rebuilds no rows.
 */
object UploadProgress {
  private val fractions = mutableStateMapOf<String, Float>()

  /** createUploaderAttachments: a file starts at 10%. Compressing it takes the next 70%, sending it the rest. */
  private const val START = 0.1f
  private const val REST = 0.9f
  private const val COMPRESS_SHARE = 0.7f

  /** The uploads that were compressed first. */
  private val compressed = ConcurrentHashMap.newKeySet<String>()

  fun of(id: String): Float = fractions[id] ?: START

  fun report(id: String, compressing: Boolean, fraction: Float) {
    if (compressing) compressed.add(id)
    val before = if (id in compressed) COMPRESS_SHARE else 0f
    fractions[id] = START + if (compressing) fraction * COMPRESS_SHARE else before + fraction * (REST - before)
  }

  fun forget(id: String) {
    fractions.remove(id)
    compressed.remove(id)
  }
}
