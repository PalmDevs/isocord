package me.palmdevs.isocord.upload

import android.util.Base64
import kotlin.math.log10
import kotlin.math.roundToInt

/** VOICE_RECORDING_MIN_DB and VOICE_RECORDING_MAX_DB (VoiceMessageConstants): the levels a wave spans. */
private const val MIN_DB = -100.0
private const val MAX_DB = 0.0

/** WAVEFORM_WAVE_MAX_VALUE: the wave of a level at [MAX_DB]. */
private const val WAVE_MAX = 255.0

/** WAVEFORM_MAX_SAMPLES: a longer waveform is averaged down to this many waves. */
private const val MAX_SAMPLES = 256

/** MediaRecorder.getMaxAmplitude's full scale: 16-bit PCM. */
private const val FULL_SCALE = 32768.0
private const val DECIBELS_PER_DECADE = 20.0

/**
 * A voice message's waveform, one wave per level. VoiceMessageUtils maps each level from [MIN_DB] to [MAX_DB] onto
 * 0 to [WAVE_MAX]. Departure: the level is MediaRecorder's peak, where the reference's engine reports its own.
 * Not thread safe: the recorder's dispatcher owns it.
 */
class VoiceWaveform {
  private val waves = ArrayList<Double>()

  /** Adds the wave of a peak [amplitude] and returns it as a share of [WAVE_MAX]. */
  fun add(amplitude: Int): Double {
    val db = if (amplitude > 0) DECIBELS_PER_DECADE * log10(amplitude / FULL_SCALE) else MIN_DB
    val share = ((db - MIN_DB) / (MAX_DB - MIN_DB)).coerceIn(0.0, 1.0)
    waves.add(WAVE_MAX * share)
    return share
  }

  fun clear() = waves.clear()

  /** Returns generateBase64EncodedWaveform's output: at most [MAX_SAMPLES] waves as bytes, in base64. */
  fun encode(): String {
    val sampled = if (waves.size > MAX_SAMPLES) downsample(waves, MAX_SAMPLES) else waves
    val bytes = ByteArray(sampled.size) { sampled[it].coerceAtMost(WAVE_MAX).toInt().toByte() }
    return Base64.encodeToString(bytes, Base64.NO_WRAP)
  }
}

/** Returns downsampleWaveform's output: the average of each of [count] runs of about the same length. */
private fun downsample(waves: List<Double>, count: Int): List<Double> {
  val step = waves.size.toDouble() / count
  val out = ArrayList<Double>(count)
  var start = 0
  while (out.size < count) {
    val end = minOf(((out.size + 1) * step).roundToInt(), waves.size)
    val run = waves.subList(start, maxOf(start, end))
    out.add(if (run.isEmpty()) 0.0 else run.average())
    start = maxOf(start, end)
  }
  return out
}
