package com.margelo.nitro.isocord

import android.content.Context
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import me.palmdevs.isocord.core.Haptics

/**
 * Haptic feedback (src/native/specs/IsocordHaptics.nitro.ts). Reference: HapticUtils `IMPACT_LIGHT` and
 * `IMPACT_MEDIUM` (react-native-haptic-feedback's `effectTick`). Departure: the medium one is the heavy click, as
 * budget motors barely play the tick.
 */
@DoNotStrip
@Keep
class HybridIsocordHaptics : HybridIsocordHapticsSpec() {
  private val context: Context =
    NitroModules.applicationContext ?: error("NitroModules.applicationContext is null")

  override fun impactLight() = Haptics.tick(context)

  override fun impactMedium() = Haptics.heavyClick(context)
}
