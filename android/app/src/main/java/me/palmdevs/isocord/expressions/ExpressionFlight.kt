package me.palmdevs.isocord.expressions

import android.app.Activity
import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.compositionLocalOf
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.geometry.lerp
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.util.lerp
import coil3.compose.AsyncImage
import com.facebook.react.bridge.ReactContext
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.PI
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import me.palmdevs.isocord.chat.rows.SENDING_ALPHA_MAX
import me.palmdevs.isocord.chat.rows.reactionId
import me.palmdevs.isocord.core.DisposeAfterDetach
import me.palmdevs.isocord.core.Haptics

// Our own, not in the reference (its pickers have no shared-element motion): the tapped tile flies into the pending
// row, and an emoji picked as a reaction flies onto its chip.

/** Duration of the shared-element flight from picker tile to chat row. */
private const val FLIGHT_MS = 350

/** A super reaction's flight is longer, so its shaking and confetti are seen. */
private const val SUPER_FLIGHT_MS = 450

/** A super reaction's shake: its share of the emoji's size, its turn, and how often each repeats in a flight. */
private const val SHAKE_OFFSET = 0.11f
private const val SHAKE_DEGREES = 11f
private const val SHAKE_CYCLES_X = 10
private const val SHAKE_CYCLES_Y = 8
private const val SHAKE_CYCLES_TURN = 7

/** Share of the flight the shake takes to build up. From there it calms down until the chip. */
private const val SHAKE_RAMP = 0.15f

/** How long before a reaction lands its chip starts to take its colours. */
private const val SETTLE_LEAD_MS = 120L

private const val FULL_CIRCLE = 2 * PI.toFloat()

/** Gentle ease-out without FastOutSlowIn's sharp mid-curve snap. */
private val FLIGHT_EASING = CubicBezierEasing(0.22f, 0.68f, 0.36f, 1f)

/** Max wait for the pending row to lay out in ChatView before fading out. */
private const val TARGET_WAIT_MS = 450L

/** How long a reaction waits for a chip before it leaves towards a message its list doesn't show. */
private const val UNSHOWN_WAIT_MS = 150L

/** Short fade-out if the destination row never appears on screen. */
private const val ABORT_FADE_MS = 120

/** Provides the stable message key (`changes.lazyKey(row.key)`) for rows in ChatList. */
val LocalChatFlightKey = staticCompositionLocalOf<String?> { null }

/** Provides the active flight targeting the current sticker or inline GIF in ChatList. */
val LocalChatFlightTarget = compositionLocalOf<ActiveFlight?> { null }

/** Staged origin captured on tap before JS creates the pending message and binds its nonce. */
internal class StagedFlight(
  val origin: Rect,
  val originCornerDp: Float,
  val targetCornerDp: Float,
  val crop: Boolean,
  val bitmap: ImageBitmap?,
  val url: String,
)

/** Live flight from the [staged] origin in window pixels to its target's tracked window rect. */
class ActiveFlight internal constructor(
  internal val key: String,
  internal val staged: StagedFlight,
  /** The message reacted to, null for a flight to a pending row. */
  private val messageId: String?,
  /** A super reaction: shakes and drops confetti on the way, and vibrates as it lands. */
  internal val burst: Boolean,
) {
  internal val reaction = messageId != null
  internal val progress = Animatable(0f)
  val bitmap: ImageBitmap? get() = staged.bitmap
  var targetSending by mutableStateOf(!reaction)

  /** Gave up: the target shows again while the flying copy fades out. */
  internal var aborted by mutableStateOf(false)
  /** About to land. */
  internal var settling by mutableStateOf(false)
  private val targets = ArrayList<FlightTargetNode>()
  private var top: FlightTargetNode? = null
  private var lastRect: Rect? = null

  /** Where it fades out, for a chip that isn't in view when it starts. */
  private var exit: FlightExit? = null

  /** Landed, gave up or was cleared. */
  internal var done = false

  internal fun offer(target: FlightTargetNode) {
    if (target in targets) return
    targets += target
    pickTop()
  }

  internal fun withdraw(target: FlightTargetNode) {
    if (targets.remove(target)) pickTop()
  }

  /** Several views can draw the same message, such as the chat and the media viewer over it. */
  private fun pickTop() {
    top = targets.reduceOrNull { a, b -> if (a.drawsOver(b)) a else b }
  }

  /** Re-reads the target's window bounds in case an ancestor scrolled or resized. Its last ones once it is gone. */
  internal fun currentTarget(): Rect? {
    exit?.let { return it.target() }
    top?.rect()?.let { lastRect = it }
    return lastRect
  }

  /**
   * Returns whether there is something to start towards. A reaction whose chip is out of view fades out on the chip's
   * side. [waited] long enough, so does one whose chip stays under the composer (a growing row starts there), and one
   * without a chip fades out towards its message.
   */
  internal fun aim(waited: Boolean): Boolean {
    if (messageId == null) return currentTarget() != null
    val chip = top
    val away = if (chip == null) FlightLists.exit(messageId, staged.origin) else chip.exit()
    if (chip != null && away == null) return chip.isOnScreen()
    if (waited || chip?.isOutOfView() == true) exit = away
    return exit != null
  }

  /**
   * Returns whether there is still something to fly to. A reaction's chip may scroll out of view on the way. A
   * pending row may lose its GIF for a moment when the server confirms it, so its last place will do.
   */
  internal fun hasTarget(): Boolean = when {
    exit != null -> true
    reaction -> top?.isShown() == true
    else -> currentTarget() != null
  }

  /** How much it has faded on the way to an edge. */
  internal fun exitAlpha(): Float = exit?.alpha(staged.origin, currentRect()) ?: 1f

  /** What its confetti stays in, for one that fades out at an edge. */
  internal fun exitBounds(): Rect? = exit?.shown

  /** Where it is now, in window pixels. */
  internal fun currentRect(): Rect = lerp(staged.origin, currentTarget() ?: staged.origin, progress.value)
}

/** Coordinates picker-to-chat flights across separate ComposeView roots. */
object ExpressionFlightRegistry {
  private val nextId = AtomicInteger(1)
  private var stagedKey: String? = null
  private var stagedValue: StagedFlight? = null
  internal val activeFlights = mutableStateMapOf<String, ActiveFlight>()

  /** Confetti of super reactions, which outlasts their flights. */
  internal val confetti = mutableStateListOf<FlightConfetti>()

  /** Captures a tapped picker item's window rect and visual, returning its `flightId`. */
  internal fun stage(
    origin: Rect,
    originCornerDp: Float,
    targetCornerDp: Float,
    crop: Boolean,
    bitmap: ImageBitmap?,
    url: String,
  ): String {
    val id = newFlightId()
    stagedKey = id
    stagedValue = StagedFlight(origin, originCornerDp, targetCornerDp, crop, bitmap, url)
    return id
  }

  /** Returns an id to stage with. Safe on any thread, so JS gets it at once. */
  fun newFlightId(): String = "f${nextId.getAndIncrement()}"

  /** Stages the image shown in a React Native [view] as [flightId]. Nothing when it shows none yet. */
  fun stageImage(flightId: String, view: View) {
    val image = view.shownImage() ?: return
    val bitmap = snapshotDrawable(image.drawable, copy = true) ?: return
    val (left, top) = IntArray(2).also { image.getLocationInWindow(it) }
    val origin = Rect(Offset(left.toFloat(), top.toFloat()), Size(image.width.toFloat(), image.height.toFloat()))
    if (origin.isEmpty) return
    stagedKey = flightId
    stagedValue = StagedFlight(origin, originCornerDp = 0f, targetCornerDp = 0f, crop = false, bitmap, url = "")
  }

  /** Promotes a staged tap to an active flight keyed by `nonce` and ensures the overlay is attached. */
  fun bind(flightId: String, nonce: String, activity: Activity?) =
    start(flightId, nonce, messageId = null, burst = false, activity)

  /** Promotes a staged tap to an active flight to the message's chip of that emoji (`Reaction.key`) and kind. */
  fun bindReaction(flightId: String, messageId: String, emojiKey: String, burst: Boolean, activity: Activity?) =
    start(flightId, reactionFlightKey(messageId, reactionId(emojiKey, burst)), messageId, burst, activity)

  private fun start(flightId: String, key: String, messageId: String?, burst: Boolean, activity: Activity?) {
    if (flightId.isEmpty() || key.isEmpty()) return
    val staged = if (stagedKey == flightId) stagedValue else null
    stagedKey = null
    stagedValue = null
    // Without an overlay nothing would end the flight and show its target.
    if (staged == null || activity == null || !ensureOverlay(activity)) return
    activeFlights.put(key, ActiveFlight(key, staged, messageId, burst))?.done = true
  }

  internal fun activeFor(nonce: String?): ActiveFlight? {
    if (nonce == null || activeFlights.isEmpty()) return null
    return activeFlights[nonce]
  }

  /** Drops [pieces] of confetti of [emoji] off [from], in window pixels, where [view] shows it. */
  internal fun burst(view: View, from: Rect, emoji: ImageBitmap, pieces: Int) {
    val activity = (view.context as? ReactContext)?.currentActivity ?: return
    if (!ensureOverlay(activity)) return
    confetti += FlightConfetti(emoji, { from }, { FlightLists.listRect(view) }, done = { true }, burst = pieces)
  }

  /** Ends [flight], unless a newer one took its key. */
  internal fun finish(flight: ActiveFlight) {
    flight.done = true
    if (activeFlights[flight.key] === flight) activeFlights.remove(flight.key)
  }

  /** Ends every flight, showing their targets: the overlay that would land them is gone. */
  internal fun clear() {
    activeFlights.values.forEach { it.done = true }
    activeFlights.clear()
    confetti.clear()
  }
}

/**
 * Returns the flight bound to [nonce]. The derived state recomposes only the row whose flight starts or ends,
 * not every row that reads the registry's map.
 */
@Composable
fun rememberActiveFlight(nonce: String?): ActiveFlight? {
  val flight by remember(nonce) { derivedStateOf { ExpressionFlightRegistry.activeFor(nonce) } }
  return flight
}

private fun reactionFlightKey(messageId: String, reactionId: String) = "reaction/$messageId/$reactionId"

/** Returns the flight to one of a message's chips (`Reaction.id`). Recomposes only that chip. */
@Composable
internal fun rememberReactionFlight(messageId: String, reactionId: String): ActiveFlight? =
  rememberActiveFlight(remember(messageId, reactionId) { reactionFlightKey(messageId, reactionId) })

private const val OVERLAY_TAG = "isocord_expression_flight_overlay"

/** Attaches a non-touchable ComposeView over the activity content root if not already present. Returns whether there is one. */
private fun ensureOverlay(activity: Activity): Boolean {
  val root = activity.findViewById<ViewGroup>(android.R.id.content) ?: return false
  if (root.findViewWithTag<FlightOverlayComposeView>(OVERLAY_TAG) != null) return true
  root.addView(
    FlightOverlayComposeView(activity).apply {
      tag = OVERLAY_TAG
      isClickable = false
      isFocusable = false
    },
    ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT),
  )
  return true
}

private class FlightOverlayComposeView(context: Context) : android.widget.FrameLayout(context) {
  init {
    addView(
      ComposeView(context).apply {
        setViewCompositionStrategy(DisposeAfterDetach)
        setContent { ExpressionFlightOverlay() }
      },
      LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT),
    )
  }

  // Never intercept touches; taps during a flight go straight through to ChatView.
  override fun dispatchTouchEvent(ev: MotionEvent?): Boolean = false

  // The activity is recreated or closed.
  override fun onDetachedFromWindow() {
    super.onDetachedFromWindow()
    ExpressionFlightRegistry.clear()
  }
}

@Composable
private fun ExpressionFlightOverlay() {
  val flights = ExpressionFlightRegistry.activeFlights.values.toList()
  val confetti = ExpressionFlightRegistry.confetti.toList()
  if (flights.isEmpty() && confetti.isEmpty()) return
  val view = LocalView.current
  var offsetX by remember { mutableIntStateOf(0) }
  var offsetY by remember { mutableIntStateOf(0) }
  Box(
    Modifier
      .fillMaxSize()
      .onGloballyPositioned {
        val loc = IntArray(2)
        view.getLocationInWindow(loc)
        offsetX = loc[0]
        offsetY = loc[1]
      },
  ) {
    confetti.forEach { key(it) { Confetti(it, offsetX, offsetY) } }
    flights.forEach { flight ->
      key(flight) {
        FlyingItem(flight, offsetX, offsetY)
      }
    }
  }
}

/**
 * Flies to the target for as long as it is there, a super reaction with its [shake]. Returns whether the flight
 * landed.
 */
private suspend fun Animatable<Float, AnimationVector1D>.fly(
  flight: ActiveFlight,
  shake: Animatable<Float, AnimationVector1D>,
): Boolean = coroutineScope {
  val duration = if (flight.burst) SUPER_FLIGHT_MS else FLIGHT_MS
  val flying = launch { animateTo(1f, tween(duration, easing = FLIGHT_EASING)) }
  val shaking = launch { if (flight.burst) shake.animateTo(1f, tween(duration, easing = LinearEasing)) }
  val watch = launch {
    while (flight.hasTarget()) withFrameNanos { }
    flying.cancel()
  }
  val settle = launch {
    delay(duration - SETTLE_LEAD_MS)
    flight.settling = true
  }
  flying.join()
  watch.cancel()
  settle.cancel()
  shaking.cancel()
  !flying.isCancelled
}

/** Moves and resizes an item from its tile to its target, laid out again each frame. */
private fun Modifier.flyInLayout(
  flight: ActiveFlight,
  progress: Animatable<Float, AnimationVector1D>,
  offsetX: Int,
  offsetY: Int,
): Modifier = layout { measurable, _ ->
  val p = progress.value
  val origin = flight.staged.origin
  val target = flight.currentTarget() ?: origin
  val left = lerp(origin.left, target.left, p) - offsetX
  val top = lerp(origin.top, target.top, p) - offsetY
  val width = lerp(origin.width, target.width, p).coerceAtLeast(1f)
  val height = lerp(origin.height, target.height, p).coerceAtLeast(1f)
  val placeable = measurable.measure(Constraints.fixed(width.roundToInt(), height.roundToInt()))
  layout(placeable.width, placeable.height) {
    placeable.place(left.roundToInt(), top.roundToInt())
  }
}

/** Moves and scales an emoji from its tile to its chip. Laid out once, as the shape doesn't change. */
private fun Modifier.flyInLayer(
  flight: ActiveFlight,
  progress: Animatable<Float, AnimationVector1D>,
  offsetX: Int,
  offsetY: Int,
): Modifier {
  val origin = flight.staged.origin
  return layout { measurable, _ ->
    val placeable = measurable.measure(Constraints.fixed(origin.width.roundToInt(), origin.height.roundToInt()))
    layout(placeable.width, placeable.height) { placeable.place(0, 0) }
  }.graphicsLayer {
    val p = progress.value
    val target = flight.currentTarget() ?: origin
    transformOrigin = TransformOrigin(0f, 0f)
    translationX = lerp(origin.left, target.left, p) - offsetX
    translationY = lerp(origin.top, target.top, p) - offsetY
    scaleX = lerp(origin.width, target.width, p) / origin.width
    scaleY = lerp(origin.height, target.height, p) / origin.height
  }
}

/** Shakes a super reaction like a spaceship under thrust, by [time] from 0 to 1. Still at both ends. */
private fun Modifier.spaceshipShake(time: Animatable<Float, AnimationVector1D>): Modifier = graphicsLayer {
  val t = time.value
  val strength = minOf(t / SHAKE_RAMP, (1f - t) / (1f - SHAKE_RAMP)).coerceIn(0f, 1f)
  fun wave(cycles: Int) = strength * sin(t * cycles * FULL_CIRCLE)
  translationX = size.width * SHAKE_OFFSET * wave(SHAKE_CYCLES_X)
  translationY = size.height * SHAKE_OFFSET * wave(SHAKE_CYCLES_Y)
  rotationZ = SHAKE_DEGREES * wave(SHAKE_CYCLES_TURN)
}

@Composable
private fun FlyingItem(flight: ActiveFlight, offsetX: Int, offsetY: Int) {
  val progress = flight.progress
  val abortFade = remember { Animatable(1f) }
  val shake = remember { Animatable(0f) }
  val context = LocalContext.current
  val staged = flight.staged

  LaunchedEffect(flight) {
    val arrived = withTimeoutOrNull(TARGET_WAIT_MS) {
      val began = withFrameNanos { it }
      var now = began
      while (!flight.aim(waited = now - began >= UNSHOWN_WAIT_MS * 1_000_000)) now = withFrameNanos { it }
    }
    if (arrived != null && flight.burst) staged.bitmap?.let {
      ExpressionFlightRegistry.confetti += FlightConfetti(it, flight::currentRect, flight::exitBounds, done = { flight.done })
    }
    if (arrived == null || !progress.fly(flight, shake)) {
      flight.aborted = true
      abortFade.animateTo(0f, tween(ABORT_FADE_MS))
    } else if (flight.burst) {
      Haptics.heavyClick(context)
    }
    ExpressionFlightRegistry.finish(flight)
  }

  val scale = if (staged.crop) ContentScale.Crop else ContentScale.Fit
  val move = if (flight.reaction) {
    Modifier.flyInLayer(flight, progress, offsetX, offsetY)
  } else {
    Modifier.flyInLayout(flight, progress, offsetX, offsetY)
  }

  Box(
    move
      .then(if (flight.burst) Modifier.spaceshipShake(shake) else Modifier)
      .graphicsLayer {
        val p = progress.value
        val targetAlpha = if (flight.targetSending) SENDING_ALPHA_MAX else 1f
        alpha = lerp(1f, targetAlpha, p) * abortFade.value * flight.exitAlpha()
        val corner = lerp(staged.originCornerDp, staged.targetCornerDp, p)
        if (corner > 0f) {
          shape = RoundedCornerShape(corner.dp)
          clip = true
        }
      },
  ) {
    if (staged.bitmap != null) {
      Image(
        bitmap = staged.bitmap,
        contentDescription = null,
        contentScale = scale,
        modifier = Modifier.fillMaxSize(),
      )
    } else if (staged.url.isNotEmpty()) {
      AsyncImage(
        model = staged.url,
        contentDescription = null,
        contentScale = scale,
        modifier = Modifier.fillMaxSize(),
      )
    }
  }
}
