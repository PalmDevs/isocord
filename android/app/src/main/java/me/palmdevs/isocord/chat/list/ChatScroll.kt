package me.palmdevs.isocord.chat.list

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animate
import androidx.compose.animation.core.tween
import androidx.compose.foundation.MutatorMutex
import androidx.compose.foundation.gestures.animateScrollBy
import androidx.compose.foundation.gestures.scrollBy
import androidx.compose.foundation.lazy.LazyListItemInfo
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import kotlin.math.abs
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import com.facebook.react.bridge.ReadableMap
import me.palmdevs.isocord.expressions.FADE_MS

/** What JS asks the list to scroll to (the `scrollTarget` prop). */
class ScrollTarget(
  /** The chat the request is for, so one meant for another chat is ignored. */
  val scrollKey: String,
  /** The row's key (a message id); null scrolls to the newest message. */
  val messageId: String?,
  /** Each request has its own nonce, so asking for the same message twice scrolls twice. */
  val nonce: Int,
  /** Flash the message once it is in place. */
  val flash: Boolean,
)

/** Reads the `scrollTarget` struct of ChatViewNativeComponent.ts. */
fun parseScrollTarget(map: ReadableMap) = ScrollTarget(
  scrollKey = map.getString("scrollKey").orEmpty(),
  messageId = if (map.hasKey("messageId")) map.getString("messageId") else null,
  nonce = map.getInt("nonce"),
  flash = map.getBoolean("flash"),
)

private val Decelerate = CubicBezierEasing(0f, 0f, 0.2f, 1f)

/** A target within this many viewports of what is laid out is reached with one animation. */
private const val SHORT_VIEWPORTS = 2f

/**
 * LinearSmoothScroller's DecelerateInterpolator, for the last leg of a long scroll. Starts at twice its average speed,
 * where [Decelerate] starts at five times.
 */
private val DecelerateQuad = Easing { 1f - (1f - it) * (1f - it) }

/**
 * The first leg of a long scroll runs at constant speed over one viewport. The last leg slows down over one viewport
 * into place, starting at the first leg's speed. Near LinearSmoothScroller's 25 ms per inch for a phone's viewport.
 */
private const val LEG_ONE_MS = 140
private const val LEG_TWO_MS = 2 * LEG_ONE_MS

/** A near scroll lasts [NEAR_BASE_MS] plus [NEAR_PER_VIEWPORT_MS] per viewport, then settles in [NEAR_REST_MS]. */
private const val NEAR_BASE_MS = 180
private const val NEAR_PER_VIEWPORT_MS = 120
private const val NEAR_REST_MS = 120

/** The longest [scrollToRow] runs, in ms. JS waits longer than this before it counts a jump as settled. */
val LONGEST_SCROLL_MS = maxOf(
  NEAR_BASE_MS + (NEAR_PER_VIEWPORT_MS * SHORT_VIEWPORTS).toInt(),
  LEG_ONE_MS + LEG_TWO_MS,
) + MAX_CORRECTIONS * NEAR_REST_MS

/** How often a landing is corrected while the rows around the target still change size or move. */
private const val MAX_CORRECTIONS = 3

/**
 * The one way the chat list scrolls to a row by code. Positions follow the layout direction: positive goes older.
 * Near targets get one animation. Far ones, like Telegram: animate a viewport, jump to a viewport short of the
 * target, animate the rest. The list dims around the jump ([fade]).
 * The newest row (`center = false`) ends flush with the bottom. Others are centred, or top-aligned with [margin] px if taller.
 * [indexOf] is asked again at every step: newer messages that load on the way move the target. -1 once it is gone.
 */
suspend fun LazyListState.scrollToRow(center: Boolean, margin: Float, fade: ChatJumpFade, indexOf: () -> Int) {
  val info = layoutInfo
  val viewportStart = info.viewportStartOffset
  val viewportEnd = info.viewportEndOffset
  val viewport = (viewportEnd - viewportStart).toFloat()
  val visible = info.visibleItemsInfo
  val index = indexOf()
  if (visible.isEmpty() || viewport <= 0f || index !in 0 until info.totalItemsCount) return
  val goal = if (center) (viewportStart + viewportEnd) / 2f else 0f

  fun distanceTo(item: LazyListItemInfo): Float = when {
    center && item.size > viewport - 2 * margin -> item.offset + item.size - (viewportEnd - margin)
    center -> item.offset + item.size / 2f - goal
    else -> item.offset - goal
  }

  fun laidOut(): LazyListItemInfo? = indexOf().let { at -> layoutInfo.visibleItemsInfo.firstOrNull { it.index == at } }

  fun millis(distance: Float) = (NEAR_BASE_MS + NEAR_PER_VIEWPORT_MS * (abs(distance) / viewport).coerceAtMost(SHORT_VIEWPORTS)).toInt()

  // Lands exactly, wherever the legs before ended: estimates are off, and rows change size as they are composed.
  suspend fun settle() {
    repeat(MAX_CORRECTIONS) {
      val item = laidOut()
      if (item == null) {
        val at = indexOf()
        if (at !in 0 until layoutInfo.totalItemsCount) return
        scrollToItem(at)
        scrollBy(distanceTo(laidOut() ?: return))
      } else {
        val rest = distanceTo(item)
        // A target near either end of the list can't reach its place.
        if (abs(rest) <= 1f || animateScrollBy(rest, tween(NEAR_REST_MS, easing = Decelerate)) == 0f) return
      }
    }
  }

  laidOut()?.let { item ->
    val distance = distanceTo(item)
    animateScrollBy(distance, tween(millis(distance), easing = Decelerate))
    return settle()
  }

  // Not on screen: estimate the distance from the average row height until the target can be measured.
  val first = visible.first()
  val last = visible.last()
  val average = visible.sumOf { it.size } / visible.size.toFloat()
  val direction = if (index > last.index) 1f else -1f
  val estimate = if (direction > 0) {
    val rows = index - last.index
    last.offset + last.size + (rows - if (center) 0.5f else 1f) * average - goal
  } else {
    val rows = first.index - index
    first.offset - (rows - if (center) 0.5f else 0f) * average - goal
  }

  if (abs(estimate) <= SHORT_VIEWPORTS * viewport) {
    animateScrollBy(estimate, tween(millis(estimate), easing = Decelerate))
    return settle()
  }

  fade.around {
    // A list that was just replaced is hidden already: nothing to scroll away from.
    if (!fade.hidden) {
      leave(direction, fade, LEG_ONE_MS, LOADED_ALPHA)
    }
    val at = indexOf()
    if (at !in 0 until layoutInfo.totalItemsCount) return@around
    scrollToItem(at)
    val rest = distanceTo(laidOut() ?: return@around)
    // Jump to one viewport short of where the target rests, whatever its alignment, then animate that viewport.
    val jumped = scrollBy(rest - direction * viewport)
    coroutineScope {
      launch { fade.show(LEG_TWO_MS) }
      animateScrollBy(rest - jumped, tween(LEG_TWO_MS, easing = DecelerateQuad))
    }
  }
  settle()
}

/** A far scroll's first leg: one viewport [direction]wards while the list fades to [alpha]. */
private suspend fun LazyListState.leave(
  direction: Float,
  fade: ChatJumpFade,
  fadeMs: Int,
  alpha: Float,
) = coroutineScope {
  val viewport = (layoutInfo.viewportEndOffset - layoutInfo.viewportStartOffset).toFloat()
  launch { fade.hide(fadeMs, alpha) }
  animateScrollBy(direction * viewport, tween(LEG_ONE_MS, easing = LinearEasing))
}

/** A far scroll within the loaded rows, or a reload of the present, fades less than a jump to another window. */
internal const val LOADED_ALPHA = 0.5f

/** A jump to the present fades faster than a scroll's legs, and not all the way: it may wait for the page in between. */
private const val PRESENT_HIDE_MS = 100
internal const val PRESENT_SHOW_MS = 140
internal const val PRESENT_ALPHA = 0.25f

/** When the rows are asked for, so they arrive about as the first leg ends and don't cut it short. */
private const val PRESENT_REQUEST_MS = 70L

/** The longest a list that left for the present stays hidden. A slower page finds it shown. */
private const val PRESENT_WAIT_MS = 1_500L

/**
 * Leaves a detached window, as a far [scrollToRow] starts, for the present [request] brings. [arrived] waits for it.
 * It replaces the rows and lands with [settleOnNewest].
 */
internal suspend fun LazyListState.leaveForPresent(
  fade: ChatJumpFade,
  request: () -> Unit,
  arrived: suspend () -> Unit,
) = fade.around(PRESENT_SHOW_MS) {
  coroutineScope {
    launch {
      delay(PRESENT_REQUEST_MS)
      request()
    }
    leave(direction = -1f, fade, PRESENT_HIDE_MS, PRESENT_ALPHA)
  }
  withTimeoutOrNull(PRESENT_WAIT_MS) { arrived() }
}

/** The list's scrolls by code: whether one runs, and the fade around it. */
class ChatJump(scope: CoroutineScope) {
  val fade = ChatJumpFade(scope)

  private var runs by mutableIntStateOf(0)
  val running: Boolean get() = runs > 0

  suspend fun run(scroll: suspend () -> Unit) {
    runs++
    try {
      scroll()
    } finally {
      runs--
    }
  }
}

/** The list's opacity around a jump, which hides the cut from one set of rows to another. */
class ChatJumpFade(private val scope: CoroutineScope) {
  var alpha by mutableFloatStateOf(1f)
    private set

  private val mutex = MutatorMutex()

  val hidden: Boolean get() = alpha < HIDDEN_BELOW

  /** Hides the list at once, from the composition that replaces its rows. */
  fun cut(to: Float) {
    alpha = to
  }

  suspend fun hide(millis: Int, to: Float) = run(to, millis)

  suspend fun show(millis: Int = LEG_TWO_MS) = run(1f, millis)

  /** Runs [jump], which hides and shows the list. One that is cut short still leaves it shown. */
  suspend fun around(showMillis: Int = LEG_TWO_MS, jump: suspend () -> Unit) = try {
    jump()
  } finally {
    if (alpha < 1f) scope.launch { show(showMillis) }
  }

  private suspend fun run(to: Float, millis: Int) = mutex.mutate {
    animate(alpha, to, animationSpec = tween(millis, easing = LinearEasing)) { value, _ -> alpha = value }
  }

  private companion object {
    const val HIDDEN_BELOW = 0.5f
  }
}

/** Lands on the newest row as the last leg of a far [scrollToRow] does: from a viewport above it, slowing down. */
internal suspend fun LazyListState.settleOnNewest() {
  scrollToItem(0)
  val viewport = (layoutInfo.viewportEndOffset - layoutInfo.viewportStartOffset).toFloat()
  val moved = scrollBy(viewport)
  animateScrollBy(-moved, tween(LEG_TWO_MS, easing = DecelerateQuad))
}

/**
 * The flash of a message that was jumped to: [alpha] fades from 1 to 0 while [id] is the message.
 * Also the message the composer replies to or edits, lit while [composerTarget] is its id.
 */
class ChatHighlight {
  var id by mutableStateOf<String?>(null)
    private set
  val alpha = Animatable(0f)

  /** The message the composer replies to or edits (the `composerTargetId` prop). */
  var composerTarget by mutableStateOf<String?>(null)

  /** One flash at a time: a new one cancels the running one and waits for its cleanup before it starts. */
  private val mutex = MutatorMutex()

  suspend fun flash(id: String) = mutex.mutate {
    this.id = id
    try {
      alpha.snapTo(1f)
      delay(HOLD_MS)
      alpha.animateTo(0f, tween(FADE_MS, easing = LinearEasing))
    } finally {
      this.id = null
    }
  }

  private companion object {
    const val HOLD_MS = 800L
    const val FADE_MS = 1200
  }
}

val LocalChatHighlight = staticCompositionLocalOf { ChatHighlight() }
