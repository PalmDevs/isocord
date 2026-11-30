package me.palmdevs.isocord.expressions

import android.app.Activity
import android.content.Context
import android.view.MotionEvent
import android.view.View
import android.view.ViewGroup
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.AnimationVector1D
import androidx.compose.animation.core.CubicBezierEasing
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
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.dp
import androidx.compose.ui.util.lerp
import coil3.compose.AsyncImage
import java.util.concurrent.atomic.AtomicInteger
import kotlin.math.roundToInt
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import me.palmdevs.isocord.chat.rows.SENDING_ALPHA_MAX
import me.palmdevs.isocord.core.DisposeAfterDetach

// Our own, not in the reference (its pickers have no shared-element motion): the tapped tile flies into the pending
// row, and an emoji picked as a reaction flies onto its chip.

/** Duration of the shared-element flight from picker tile to chat row. */
private const val FLIGHT_MS = 350

/** Gentle ease-out without FastOutSlowIn's sharp mid-curve snap. */
private val FLIGHT_EASING = CubicBezierEasing(0.22f, 0.68f, 0.36f, 1f)

/** Max wait for the pending row to lay out in ChatView before fading out. */
private const val TARGET_WAIT_MS = 450L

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
  internal val reaction: Boolean,
) {
  val bitmap: ImageBitmap? get() = staged.bitmap
  var targetSending by mutableStateOf(!reaction)

  /** Gave up: the target shows again while the flying copy fades out. */
  internal var aborted by mutableStateOf(false)
  private val targets = ArrayList<FlightTargetNode>()
  private var top: FlightTargetNode? = null
  private var lastRect: Rect? = null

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
    top?.rect()?.let { lastRect = it }
    return lastRect
  }

  /**
   * Returns whether there is something to fly to. A reaction's chip has to stay on screen. A pending row may lose
   * its GIF for a moment when the server confirms it, so its last place will do.
   */
  internal fun hasTarget(): Boolean = if (reaction) top?.isOnScreen() == true else currentTarget() != null
}

/** Coordinates picker-to-chat flights across separate ComposeView roots. */
object ExpressionFlightRegistry {
  private val nextId = AtomicInteger(1)
  private var stagedKey: String? = null
  private var stagedValue: StagedFlight? = null
  internal val activeFlights = mutableStateMapOf<String, ActiveFlight>()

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
  fun bind(flightId: String, nonce: String, activity: Activity?) = start(flightId, nonce, reaction = false, activity)

  /** Promotes a staged tap to an active flight to the message's chip of that emoji (`Reaction.key`). */
  fun bindReaction(flightId: String, messageId: String, emojiKey: String, activity: Activity?) =
    start(flightId, reactionFlightKey(messageId, emojiKey), reaction = true, activity)

  private fun start(flightId: String, key: String, reaction: Boolean, activity: Activity?) {
    if (flightId.isEmpty() || key.isEmpty()) return
    val staged = if (stagedKey == flightId) stagedValue else null
    stagedKey = null
    stagedValue = null
    // Without an overlay nothing would end the flight and show its target.
    if (staged == null || activity == null || !ensureOverlay(activity)) return
    activeFlights[key] = ActiveFlight(key, staged, reaction)
  }

  internal fun activeFor(nonce: String?): ActiveFlight? {
    if (nonce == null || activeFlights.isEmpty()) return null
    return activeFlights[nonce]
  }

  /** Ends [flight], unless a newer one took its key. */
  internal fun finish(flight: ActiveFlight) {
    if (activeFlights[flight.key] === flight) activeFlights.remove(flight.key)
  }

  /** Ends every flight, showing their targets: the overlay that would land them is gone. */
  internal fun clear() = activeFlights.clear()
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

private fun reactionFlightKey(messageId: String, emojiKey: String) = "reaction/$messageId/$emojiKey"

/** Returns the flight to a message's chip of an emoji (`Reaction.key`). Recomposes only that chip. */
@Composable
internal fun rememberReactionFlight(messageId: String, emojiKey: String): ActiveFlight? =
  rememberActiveFlight(remember(messageId, emojiKey) { reactionFlightKey(messageId, emojiKey) })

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
  if (flights.isEmpty()) return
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
    flights.forEach { flight ->
      key(flight) {
        FlyingItem(flight, offsetX, offsetY)
      }
    }
  }
}

/** Flies to the target for as long as it is there. Returns whether the flight landed. */
private suspend fun Animatable<Float, AnimationVector1D>.fly(flight: ActiveFlight): Boolean = coroutineScope {
  val flying = launch { animateTo(1f, tween(FLIGHT_MS, easing = FLIGHT_EASING)) }
  val watch = launch {
    while (flight.hasTarget()) withFrameNanos { }
    flying.cancel()
  }
  flying.join()
  watch.cancel()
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

@Composable
private fun FlyingItem(flight: ActiveFlight, offsetX: Int, offsetY: Int) {
  val progress = remember { Animatable(0f) }
  val abortFade = remember { Animatable(1f) }

  LaunchedEffect(flight) {
    val arrived = withTimeoutOrNull(TARGET_WAIT_MS) {
      while (!flight.hasTarget()) withFrameNanos { }
    }
    if (arrived == null || !progress.fly(flight)) {
      flight.aborted = true
      abortFade.animateTo(0f, tween(ABORT_FADE_MS))
    }
    ExpressionFlightRegistry.finish(flight)
  }

  val staged = flight.staged
  val scale = if (staged.crop) ContentScale.Crop else ContentScale.Fit
  val move = if (flight.reaction) {
    Modifier.flyInLayer(flight, progress, offsetX, offsetY)
  } else {
    Modifier.flyInLayout(flight, progress, offsetX, offsetY)
  }

  Box(
    move
      .graphicsLayer {
        val p = progress.value
        val targetAlpha = if (flight.targetSending) SENDING_ALPHA_MAX else 1f
        alpha = lerp(1f, targetAlpha, p) * abortFade.value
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
