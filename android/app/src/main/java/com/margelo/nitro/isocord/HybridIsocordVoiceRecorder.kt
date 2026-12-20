package com.margelo.nitro.isocord

import android.os.Build
import android.view.WindowManager
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.UiThreadUtil
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import java.util.concurrent.CopyOnWriteArrayList
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import me.palmdevs.isocord.upload.VOICE_MESSAGE_FILENAME
import me.palmdevs.isocord.upload.VOICE_MESSAGE_MIME_TYPE
import me.palmdevs.isocord.upload.VoiceRecorder

/**
 * Voice message recording (src/native/specs/IsocordVoiceRecorder.nitro.ts). Keeps the screen on while recording,
 * as VoiceMessageOverlay's `useWakeLock` does: a recording stops when the app goes to the background.
 */
@DoNotStrip
@Keep
class HybridIsocordVoiceRecorder : HybridIsocordVoiceRecorderSpec() {
  private val context: ReactApplicationContext =
    NitroModules.applicationContext ?: error("NitroModules.applicationContext is null")
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
  private val listeners = CopyOnWriteArrayList<(Double) -> Unit>()
  private val recorder = VoiceRecorder(context) { level -> listeners.forEach { it(level) } }

  override val supported: Boolean
    get() = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q

  override fun start(): Promise<Unit> =
    Promise.async(scope) {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) throw UnsupportedOperationException("needs Android 10")
      recorder.start()
      keepScreenOn(true)
    }

  override fun stop(): Promise<VoiceRecording> =
    Promise.async(scope) {
      keepScreenOn(false)
      val recording = recorder.stop()
      VoiceRecording(
        uri = recording.uri,
        filename = VOICE_MESSAGE_FILENAME,
        mimeType = VOICE_MESSAGE_MIME_TYPE,
        durationSecs = recording.durationSecs,
        waveform = recording.waveform,
      )
    }

  override fun cancel() {
    keepScreenOn(false)
    recorder.cancel()
  }

  override fun onLevel(listener: (level: Double) -> Unit): () -> Unit {
    listeners.add(listener)
    return { listeners.remove(listener) }
  }

  override fun dispose() {
    keepScreenOn(false)
    listeners.clear()
    recorder.dispose()
    scope.cancel()
    super.dispose()
  }

  private fun keepScreenOn(on: Boolean) = UiThreadUtil.runOnUiThread {
    val window = context.currentActivity?.window ?: return@runOnUiThread
    if (on) {
      window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    } else {
      window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }
  }
}
