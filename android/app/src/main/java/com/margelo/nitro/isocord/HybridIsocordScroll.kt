package com.margelo.nitro.isocord

import android.view.View
import android.view.ViewGroup
import android.widget.HorizontalScrollView
import android.widget.ScrollView
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import com.margelo.nitro.NitroModules
import me.palmdevs.isocord.core.ScrollHalter

/**
 * Stops scrolling in progress (src/native/specs/IsocordScroll.nitro.ts). A tab switch calls it, so a fling does not
 * carry on in the tab that was left.
 */
@DoNotStrip
@Keep
class HybridIsocordScroll : HybridIsocordScrollSpec() {
  private val context: ReactApplicationContext =
    NitroModules.applicationContext ?: error("NitroModules.applicationContext is null")

  override fun halt() {
    UiThreadUtil.runOnUiThread {
      val root = context.currentActivity?.window?.decorView ?: return@runOnUiThread
      halt(root)
    }
  }

  private fun halt(view: View) {
    when (view) {
      // A Compose list.
      is ScrollHalter -> view.haltScrolls()
      // React Native's ScrollView, which FlashList draws its list with.
      is ScrollView -> view.fling(0)
      is HorizontalScrollView -> view.fling(0)
    }
    if (view is ViewGroup) {
      for (index in 0 until view.childCount) halt(view.getChildAt(index))
    }
  }
}
