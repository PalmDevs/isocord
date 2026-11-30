package me.palmdevs.isocord.core

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/**
 * Haptic effects through the vibrator. A view's own feedback also follows the touch feedback setting. Needs the
 * VIBRATE permission.
 */
object Haptics {
  /** Length of the pulses where no predefined effect exists (below API 29). */
  private const val TICK_PULSE_MS = 10L
  private const val HEAVY_PULSE_MS = 30L

  fun tick(context: Context) = play(context, TICK_PULSE_MS) { VibrationEffect.EFFECT_TICK }

  fun heavyClick(context: Context) = play(context, HEAVY_PULSE_MS) { VibrationEffect.EFFECT_HEAVY_CLICK }

  /** Plays the predefined [effect], which is only read where it exists, or a pulse of [pulseMs]. */
  private fun play(context: Context, pulseMs: Long, effect: () -> Int) {
    val vibrator = vibrator(context)?.takeIf { it.hasVibrator() } ?: return
    when {
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q -> vibrator.vibrate(VibrationEffect.createPredefined(effect()))
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.O ->
        vibrator.vibrate(VibrationEffect.createOneShot(pulseMs, VibrationEffect.DEFAULT_AMPLITUDE))
      else -> @Suppress("DEPRECATION") vibrator.vibrate(pulseMs)
    }
  }

  private fun vibrator(context: Context): Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
    context.getSystemService(VibratorManager::class.java)?.defaultVibrator
  } else {
    @Suppress("DEPRECATION")
    context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
  }
}
