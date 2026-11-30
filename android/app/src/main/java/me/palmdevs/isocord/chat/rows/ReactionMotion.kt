package me.palmdevs.isocord.chat.rows

import android.content.Context
import android.os.SystemClock
import android.view.View
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.MutatePriority
import androidx.compose.foundation.MutatorMutex
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import coil3.Image
import coil3.asDrawable
import kotlin.random.Random
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import me.palmdevs.isocord.core.Haptics
import me.palmdevs.isocord.expressions.ExpressionFlightRegistry
import me.palmdevs.isocord.expressions.snapshotDrawable

// Our own, not in the reference (its super reactions play a Lottie effect over the chat or the screen).

/** A tap on a chip: the emoji dips, pops a little and settles. */
private const val DIP_SCALE = 0.85f
private const val POP_SCALE = 1.12f
private const val DIP_MS = 80
private const val POP_MS = 110
private const val SETTLE_MS = 120

/** The user's own super reaction: a bigger pop, held for a moment. */
private const val SUPER_DIP_SCALE = 0.75f
private const val SUPER_POP_SCALE = 1.35f
private const val SUPER_HOLD_MS = 160L

/** Confetti a super reaction drops off its chip. A flight drops its own. */
private const val SUPER_PIECES = 3

/** How long the confetti of a chip that just appeared waits for the chip and its image. */
private const val PIECES_WAIT_MS = 1000L

/** Someone else's super reaction: the emoji grows and tilts either way, then springs back. */
private const val BURST_SCALE = 1.45f
private const val BURST_MS = 160
private const val MAX_TILT_DEGREES = 45f

/** How long after a tap the user's super reaction still counts as its answer. */
private const val TAP_ANSWER_MS = 1000L

/** The springy way back from a super reaction's pop. */
private val springBack = spring<Float>(Spring.DampingRatioMediumBouncy, Spring.StiffnessMediumLow)

/** Moves a chip's emoji as its reaction changes. */
internal class GlyphMotion(private val scope: CoroutineScope, private val context: Context, private val view: View) {
  /** The emoji's image and place, for its confetti. */
  var image: Image? = null
  var place: LayoutCoordinates? = null

  private val scale = Animatable(1f)
  private val tilt = Animatable(0f)
  private val mutex = MutatorMutex()
  private var superTapAt: Long? = null

  val modifier = Modifier.graphicsLayer {
    scaleX = scale.value
    scaleY = scale.value
    rotationZ = tilt.value
  }

  /**
   * A tap on the chip. Adding a super reaction waits for [onChange]: without Nitro the tap toggles the normal
   * reaction instead.
   */
  fun onTap(reaction: Reaction) {
    if (reaction.burst && !reaction.me) superTapAt = SystemClock.uptimeMillis() else bounce()
  }

  /** The reaction changed from [old], null for a chip that just appeared. */
  fun onChange(old: Reaction?, new: Reaction) {
    if (!new.burst) return
    val mineChanged = (old?.me ?: false) != new.me
    when {
      !mineChanged && new.count > (old?.count ?: 0) -> burst()
      mineChanged && new.me && takeSuperTap() -> superBounce()
    }
  }

  private fun takeSuperTap(): Boolean {
    val at = superTapAt ?: return false
    superTapAt = null
    return SystemClock.uptimeMillis() - at < TAP_ANSWER_MS
  }

  private fun bounce() = play {
    straighten()
    scale.animateTo(DIP_SCALE, tween(DIP_MS, easing = FastOutSlowInEasing))
    scale.animateTo(POP_SCALE, tween(POP_MS, easing = FastOutSlowInEasing))
    scale.animateTo(1f, tween(SETTLE_MS, easing = FastOutSlowInEasing))
  }

  private fun superBounce() = play {
    straighten()
    scale.animateTo(SUPER_DIP_SCALE, tween(DIP_MS, easing = FastOutSlowInEasing))
    Haptics.heavyClick(context)
    scope.launch { dropConfetti() }
    scale.animateTo(SUPER_POP_SCALE, tween(POP_MS, easing = FastOutSlowInEasing))
    delay(SUPER_HOLD_MS)
    scale.animateTo(1f, springBack)
  }

  private suspend fun dropConfetti() {
    val from = withTimeoutOrNull(PIECES_WAIT_MS) {
      while (image == null || shownAt() == null) withFrameNanos {}
      shownAt()
    } ?: return
    val emoji = snapshotDrawable(image?.asDrawable(view.resources), copy = true) ?: return
    ExpressionFlightRegistry.burst(view, from, emoji, SUPER_PIECES)
  }

  /** Where the emoji is in the window, when any of it shows. */
  private fun shownAt(): Rect? = place?.takeIf { it.isAttached }?.boundsInWindow()?.takeIf { !it.isEmpty }

  private fun burst() = play {
    scope.launch { dropConfetti() }
    val angle = Random.nextFloat() * 2 * MAX_TILT_DEGREES - MAX_TILT_DEGREES
    coroutineScope {
      launch { scale.animateTo(BURST_SCALE, tween(BURST_MS, easing = FastOutSlowInEasing)) }
      launch { tilt.animateTo(angle, tween(BURST_MS, easing = FastOutSlowInEasing)) }
    }
    coroutineScope {
      launch { scale.animateTo(1f, springBack) }
      launch { tilt.animateTo(0f, springBack) }
    }
  }

  /** Takes back what an interrupted [burst] left tilted, next to the motion that starts now. */
  private fun CoroutineScope.straighten() {
    if (tilt.value != 0f) launch { tilt.animateTo(0f, tween(DIP_MS)) }
  }

  /** Runs [motion], ending the one before it. */
  private fun play(motion: suspend CoroutineScope.() -> Unit) {
    scope.launch { mutex.mutate(MutatePriority.Default) { coroutineScope(motion) } }
  }
}

/** Returns the chip's motion, told of every change of [reaction]. [appeared] marks a chip added to a shown message. */
@Composable
internal fun rememberGlyphMotion(reaction: Reaction, appeared: Boolean): GlyphMotion {
  val scope = rememberCoroutineScope()
  val context = LocalContext.current
  val view = LocalView.current
  val motion = remember { GlyphMotion(scope, context, view) }
  val last = remember { LastReaction(reaction.takeUnless { appeared }) }
  LaunchedEffect(reaction.count, reaction.me) {
    motion.onChange(last.reaction, reaction)
    last.reaction = reaction
  }
  return motion
}

private class LastReaction(var reaction: Reaction?)
