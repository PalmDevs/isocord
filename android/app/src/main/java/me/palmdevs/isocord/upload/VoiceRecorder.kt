package me.palmdevs.isocord.upload

import android.content.Context
import android.media.MediaRecorder
import android.net.Uri
import android.os.Build
import android.os.SystemClock
import android.util.Log
import androidx.annotation.RequiresApi
import java.io.File
import java.io.IOException
import java.util.UUID
import kotlin.time.Duration.Companion.milliseconds
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val TAG = "IsocordVoiceRecorder"

/** VoiceMessageUtils throttles the engine's VoiceActivity levels to one every 100 ms. */
private val LEVEL_INTERVAL = 100.milliseconds

/** Opus's own rate, in mono. */
private const val SAMPLE_RATE_HZ = 48_000
private const val CHANNELS = 1

/**
 * A guess: the reference encodes in its C++ engine (NativeEngine.startLocalAudioRecording), which RDX can't read.
 * Clear speech, and 20 minutes take about 4.8 MB.
 */
private const val BIT_RATE = 32_000

/** This launch's recordings. A failed message can only be retried in the launch that sent it. */
private const val RECORDINGS_DIR = "voice-messages"

/** The attachment's name and type (VoiceMessageButton's CloudUpload). */
const val VOICE_MESSAGE_FILENAME = "voice-message.ogg"
const val VOICE_MESSAGE_MIME_TYPE = "audio/ogg"

class Recording(val uri: String, val durationSecs: Double, val waveform: String)

/**
 * Records a voice message into an Ogg Opus file, with a level every [LEVEL_INTERVAL] for its waveform. Reference:
 * MediaEngine `startLocalAudioRecording` and `stopLocalAudioRecording`. The voice communication source brings the
 * platform's echo cancellation, noise suppression and gain control, which the reference turns on from the voice
 * settings. Runs on one serial dispatcher.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class VoiceRecorder(private val context: Context, private val onLevel: (Double) -> Unit) {
  private val dispatcher = Dispatchers.Default.limitedParallelism(1)
  private val scope = CoroutineScope(SupervisorJob() + dispatcher)
  private val dir = File(context.cacheDir, RECORDINGS_DIR)
  private val waveform = VoiceWaveform()
  private var recorder: MediaRecorder? = null
  private var file: File? = null
  private var startedAt = 0L
  private var sampling: Job? = null
  private var cleared = false

  @RequiresApi(Build.VERSION_CODES.Q)
  suspend fun start() = withContext(dispatcher) {
    discard()
    clearEarlierLaunches()
    dir.mkdirs()
    val output = File(dir, "${UUID.randomUUID()}-$VOICE_MESSAGE_FILENAME")
    val next = create()
    try {
      next.setAudioSource(MediaRecorder.AudioSource.VOICE_COMMUNICATION)
      next.setOutputFormat(MediaRecorder.OutputFormat.OGG)
      next.setAudioEncoder(MediaRecorder.AudioEncoder.OPUS)
      next.setAudioSamplingRate(SAMPLE_RATE_HZ)
      next.setAudioChannels(CHANNELS)
      next.setAudioEncodingBitRate(BIT_RATE)
      next.setOutputFile(output)
      next.prepare()
      next.start()
    } catch (e: IOException) {
      throw failed(next, output, e)
    } catch (e: RuntimeException) {
      throw failed(next, output, e)
    }
    recorder = next
    file = output
    startedAt = SystemClock.elapsedRealtime()
    waveform.clear()
    sampling = scope.launch { sample(next) }
  }

  /** Stops and hands the file over: [cancel] no longer deletes it. Throws when nothing was recorded. */
  suspend fun stop(): Recording = withContext(dispatcher) {
    val running = recorder ?: throw IllegalStateException("not recording")
    val output = file ?: throw IllegalStateException("no output")
    val elapsed = SystemClock.elapsedRealtime() - startedAt
    sampling?.cancel()
    sampling = null
    recorder = null
    file = null
    try {
      running.stop()
    } catch (e: RuntimeException) {
      // MediaRecorder throws when it has no audio yet, such as right after start.
      output.delete()
      throw e
    } finally {
      running.release()
    }
    Recording(Uri.fromFile(output).toString(), elapsed / 1000.0, waveform.encode())
  }

  /** Stops a running recording and deletes its file. */
  fun cancel() {
    scope.launch { discard() }
  }

  fun dispose() {
    scope.launch { discard() }.invokeOnCompletion { scope.cancel() }
  }

  private suspend fun sample(running: MediaRecorder) {
    // The first read only resets the peak kept since start.
    running.maxAmplitude
    while (true) {
      delay(LEVEL_INTERVAL)
      onLevel(waveform.add(running.maxAmplitude))
    }
  }

  private fun discard() {
    sampling?.cancel()
    sampling = null
    recorder?.let { running ->
      try {
        running.stop()
      } catch (e: RuntimeException) {
        Log.i(TAG, "nothing recorded before the cancel: ${e.message}")
      }
      running.release()
    }
    recorder = null
    file?.delete()
    file = null
  }

  /** Deletes the files of earlier launches, once per launch, before its first recording. */
  private fun clearEarlierLaunches() {
    if (cleared) return
    cleared = true
    dir.listFiles()?.forEach { it.delete() }
  }

  private fun failed(next: MediaRecorder, output: File, e: Exception): Exception {
    Log.w(TAG, "recording failed to start", e)
    next.release()
    output.delete()
    return e
  }

  private fun create(): MediaRecorder =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      MediaRecorder(context)
    } else {
      @Suppress("DEPRECATION")
      MediaRecorder()
    }
}
