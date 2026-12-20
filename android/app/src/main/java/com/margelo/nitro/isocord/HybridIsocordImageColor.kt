package com.margelo.nitro.isocord

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import me.palmdevs.isocord.chat.rows.cachedIconColor

/** The RGB bits of an ARGB colour. */
private const val RGB_MASK = 0xFFFFFF

/** Reads colours from images for JS (src/native/specs/IsocordImageColor.nitro.ts). */
@DoNotStrip
@Keep
class HybridIsocordImageColor : HybridIsocordImageColorSpec() {
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)

  override fun iconColor(url: String): Promise<Double?> {
    val context = NitroModules.applicationContext ?: error("NitroModules.applicationContext is null")
    return Promise.async(scope) { cachedIconColor(context, url)?.let { (it and RGB_MASK).toDouble() } }
  }

  override fun dispose() {
    scope.cancel()
    super.dispose()
  }
}
