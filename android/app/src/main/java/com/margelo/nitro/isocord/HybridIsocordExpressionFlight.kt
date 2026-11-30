package com.margelo.nitro.isocord

import android.util.Log
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.IllegalViewOperationException
import com.facebook.react.uimanager.UIManagerHelper
import com.margelo.nitro.NitroModules
import me.palmdevs.isocord.expressions.ExpressionFlightRegistry

/** Exposes [ExpressionFlightRegistry] to JS so pending sends and reactions bind to what was tapped. */
@DoNotStrip
@Keep
class HybridIsocordExpressionFlight : HybridIsocordExpressionFlightSpec() {
  override fun bind(flightId: String, nonce: String) {
    UiThreadUtil.runOnUiThread {
      ExpressionFlightRegistry.bind(flightId, nonce, NitroModules.applicationContext?.currentActivity)
    }
  }

  override fun stageImage(reactTag: Double): String {
    val flightId = ExpressionFlightRegistry.newFlightId()
    UiThreadUtil.runOnUiThread {
      val context = NitroModules.applicationContext ?: return@runOnUiThread
      val tag = reactTag.toInt()
      try {
        val view = UIManagerHelper.getUIManagerForReactTag(context, tag)?.resolveView(tag) ?: return@runOnUiThread
        ExpressionFlightRegistry.stageImage(flightId, view)
      } catch (error: IllegalViewOperationException) {
        Log.d(LOG_TAG, "Tapped image is gone", error)
      }
    }
    return flightId
  }

  override fun bindReaction(flightId: String, messageId: String, emojiKey: String, burst: Boolean) {
    UiThreadUtil.runOnUiThread {
      val activity = NitroModules.applicationContext?.currentActivity
      ExpressionFlightRegistry.bindReaction(flightId, messageId, emojiKey, burst, activity)
    }
  }

  private companion object {
    const val LOG_TAG = "IsocordExpressionFlight"
  }
}
