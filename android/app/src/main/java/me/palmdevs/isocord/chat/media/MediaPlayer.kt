package me.palmdevs.isocord.chat.media

import android.content.Context
import android.view.TextureView
import androidx.annotation.OptIn
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.requiredSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import kotlinx.coroutines.delay

/**
 * Inline playback of user-started videos and audio, on media3 ExoPlayer.
 * A player exists only while wanted: disposed rows release it, and starting a clip releases the previous one. Another
 * view of the same file takes the running player over.
 * GIF-style loops: see Gifv.kt.
 */
object PlaybackCoordinator {
  /** The id of the video or audio clip that currently owns playback. */
  var active by mutableStateOf<String?>(null)

  private var last: MediaState? = null

  /** Whether the file at [url] plays now, in a view [begin] takes it from. */
  internal fun plays(url: String): Boolean = last?.plays(url) == true

  // Not a paused one: the viewer's is paused while it closes, and the chat starts over.
  private fun MediaState.plays(url: String) = this.url == url && player?.playWhenReady == true

  /**
   * [state] starts playing [url]. Returns the player that already plays it, taken over from its view (a tile's, for the
   * viewer). A clip whose player is gone starts over.
   */
  internal fun begin(state: MediaState, url: String): ExoPlayer? {
    val before = last
    last = state
    state.url = url
    if (before === state) return null
    return before?.takeIf { it.plays(url) }?.handOver()
  }
}

class MediaState(val id: String) {
  /** What it plays, once it started. */
  internal var url: String? = null

  /** Stops following the player. */
  internal var detach: () -> Unit = {}

  /** The player waits for data. */
  internal var buffering by mutableStateOf(false)

  /** Playback was asked for and hasn't got its data yet. */
  val loading get() = buffering || (requested && player == null)

  var player by mutableStateOf<ExoPlayer?>(null)
  var playing by mutableStateOf(false)
  var positionMs by mutableLongStateOf(0L)
  var durationMs by mutableLongStateOf(0L)
  var speed by mutableFloatStateOf(1f)

  fun setPlaybackSpeed(newSpeed: Float) {
    speed = newSpeed
    player?.setPlaybackSpeed(newSpeed)
  }

  /** The user asked for playback; a player is created and kept (even when paused) until another clip takes over. */
  var requested by mutableStateOf(false)

  /** Gives the player up without stopping it. */
  internal fun handOver(): ExoPlayer? {
    val p = player ?: return null
    detach()
    positionMs = 0
    player = null
    playing = false
    buffering = false
    requested = false
    return p
  }

  fun toggle() {
    val p = player
    PlaybackCoordinator.active = id
    when {
      p == null -> requested = true
      playing -> p.pause()
      else -> p.play()
    }
  }

  fun seek(fraction: Float) {
    val p = player
    if (p == null) {
      requested = true
      return
    }
    if (durationMs > 0) {
      p.seekTo((durationMs * fraction.coerceIn(0f, 1f)).toLong())
      positionMs = p.currentPosition
    }
  }
}

private const val MEDIA_CACHE_BYTES = 256L * 1024 * 1024

/** Videos and audio, so a replay skips the network. */
@OptIn(UnstableApi::class)
private val PlayedMedia = MediaCache("media", MEDIA_CACHE_BYTES)

/** A player for the file at [url]. A local one (a file that is uploading) is not cached. */
@OptIn(UnstableApi::class)
private fun buildPlayer(context: Context, url: String): ExoPlayer {
  val direct = DefaultDataSource.Factory(context)
  val data = if (url.startsWith("http")) PlayedMedia.source(context, direct) else direct
  return ExoPlayer.Builder(context).setMediaSourceFactory(DefaultMediaSourceFactory(data)).build()
}

@Composable
fun rememberMedia(id: String, url: String): MediaState {
  val context = LocalContext.current
  val state = remember(id) { MediaState(id) }
  val active = PlaybackCoordinator.active
  LaunchedEffect(active) {
    if (active != id) state.requested = false
  }

  val lifecycle = LocalLifecycleOwner.current.lifecycle
  DisposableEffect(state.requested, url) {
    if (!state.requested) return@DisposableEffect onDispose {}
    val player = PlaybackCoordinator.begin(state, url)?.apply {
      // The viewer's mute is its own.
      volume = 1f
      play()
    } ?: buildPlayer(context, url).apply {
      setAudioAttributes(
        AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),
        true,
      )
      setMediaItem(MediaItem.fromUri(url))
      playWhenReady = true
      prepare()
    }
    player.setPlaybackSpeed(state.speed)
    state.positionMs = player.currentPosition
    val listener = object : Player.Listener {
      override fun onIsPlayingChanged(isPlaying: Boolean) {
        state.playing = isPlaying
      }

      override fun onPlaybackStateChanged(playbackState: Int) {
        state.buffering = playbackState == Player.STATE_BUFFERING
        if (playbackState == Player.STATE_READY) state.durationMs = player.duration.coerceAtLeast(0L)
        if (playbackState == Player.STATE_ENDED) {
          // Back to the start, paused, so the play button returns.
          player.seekTo(0)
          player.pause()
          state.positionMs = 0
        }
      }
    }
    player.addListener(listener)
    // prepare(), or the view it was taken from, already moved it on.
    state.buffering = player.playbackState == Player.STATE_BUFFERING
    state.playing = player.isPlaying
    if (player.playbackState == Player.STATE_READY) state.durationMs = player.duration.coerceAtLeast(0L)
    // Playback never continues once the app leaves the screen.
    val observer = LifecycleEventObserver { _, event ->
      if (event == Lifecycle.Event.ON_STOP) player.pause()
    }
    lifecycle.addObserver(observer)
    state.player = player
    state.detach = {
      player.removeListener(listener)
      lifecycle.removeObserver(observer)
    }
    onDispose {
      state.detach()
      // Handed over: it plays on elsewhere.
      if (state.player !== player) return@onDispose
      // The next play starts over, so no progress is left behind.
      state.positionMs = 0
      state.player = null
      state.playing = false
      state.buffering = false
      player.release()
    }
  }

  val player = state.player
  LaunchedEffect(player, state.playing) {
    if (player == null) return@LaunchedEffect
    while (state.playing) {
      state.positionMs = player.currentPosition
      delay(200)
    }
    state.positionMs = player.currentPosition
  }
  LaunchedEffect(player, state.speed) {
    player?.setPlaybackSpeed(state.speed)
  }
  return state
}

/**
 * Video drawn to cover its box (centre-crop). A TextureView, not a SurfaceView, so it scrolls with the list
 * and clips to rounded corners.
 */
@Composable
fun VideoSurface(player: ExoPlayer, aspect: Float, modifier: Modifier = Modifier) {
  BoxWithConstraints(modifier.clipToBounds()) {
    val boxAspect = maxWidth / maxHeight
    val width = if (aspect > boxAspect) maxHeight * aspect else maxWidth
    val height = if (aspect > boxAspect) maxHeight else maxWidth / aspect
    AndroidView(
      factory = { TextureView(it).apply { isOpaque = false } },
      update = { view -> player.setVideoTextureView(view) },
      // Pooled players outlive the tile; do not leave them drawing into a dead view.
      onRelease = { view -> player.clearVideoTextureView(view) },
      modifier = Modifier.requiredSize(width, height).align(Alignment.Center),
    )
  }
}

@Composable
fun PlayIcon(color: Color, modifier: Modifier = Modifier) {
  Canvas(modifier) {
    val path = Path().apply {
      moveTo(size.width * 0.2f, 0f)
      lineTo(size.width, size.height / 2)
      lineTo(size.width * 0.2f, size.height)
      close()
    }
    drawPath(path, color)
  }
}

@Composable
fun PauseIcon(color: Color, modifier: Modifier = Modifier) {
  Canvas(modifier) {
    val bar = size.width * 0.3f
    drawRect(color, Offset(size.width * 0.1f, 0f), Size(bar, size.height))
    drawRect(color, Offset(size.width * 0.6f, 0f), Size(bar, size.height))
  }
}

internal fun formatDuration(millis: Long): String {
  val seconds = (millis / 1000).toInt()
  return "${seconds / 60}:${(seconds % 60).toString().padStart(2, '0')}"
}
