package me.palmdevs.isocord.expressions

import android.view.View
import android.view.ViewGroup
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.boundsInWindow
import androidx.compose.ui.node.CompositionLocalConsumerModifierNode
import androidx.compose.ui.node.GlobalPositionAwareModifierNode
import androidx.compose.ui.node.ModifierNodeElement
import androidx.compose.ui.node.currentValueOf
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Dp
import me.palmdevs.isocord.chat.rows.REACTION_CHIP_HEIGHT
import me.palmdevs.isocord.chat.rows.REACTION_CHIP_PADDING_VERTICAL

/** Marks what [flight] lands on, hidden until the flight lands or gives up. */
fun Modifier.flightTarget(flight: ActiveFlight?): Modifier =
  if (flight == null) {
    this
  } else {
    this
      .then(FlightTargetElement(flight))
      .graphicsLayer { alpha = if (flight.aborted) 1f else 0f }
  }

private data class FlightTargetElement(val flight: ActiveFlight) : ModifierNodeElement<FlightTargetNode>() {
  override fun create() = FlightTargetNode(flight)

  override fun update(node: FlightTargetNode) = node.retarget(flight)
}

/** One place a flight can land, offered to it from the first placement until detached. */
internal class FlightTargetNode(private var flight: ActiveFlight) :
  Modifier.Node(), GlobalPositionAwareModifierNode, CompositionLocalConsumerModifierNode {
  private var placed: LayoutCoordinates? = null
  private var host: View? = null

  override fun onGloballyPositioned(coordinates: LayoutCoordinates) {
    placed = coordinates
    host = currentValueOf(LocalView)
    flight.offer(this)
  }

  override fun onDetach() {
    placed = null
    host = null
    flight.withdraw(this)
  }

  fun retarget(next: ActiveFlight) {
    if (next === flight) return
    flight.withdraw(this)
    flight = next
    if (placed != null) next.offer(this)
  }

  /**
   * Returns the live window rect: the laid-out size around where the centre is drawn. An ancestor that scales in
   * moves it but doesn't shrink it.
   */
  fun rect(): Rect? {
    val coords = placed?.takeIf { it.isAttached } ?: return null
    val size = Size(coords.size.width.toFloat(), coords.size.height.toFloat())
    if (size.isEmpty()) return null
    val center = coords.localToWindow(Offset(size.width / 2, size.height / 2))
    return Rect(Offset(center.x - size.width / 2, center.y - size.height / 2), size)
  }

  /** Returns whether any of it is shown: attached, in a shown view and not clipped away by the list. */
  fun isOnScreen(): Boolean =
    host?.isShown == true && placed?.takeIf { it.isAttached }?.boundsInWindow()?.isEmpty == false

  /** Returns whether its view is shown, wherever it scrolled to. */
  fun isShown(): Boolean = host?.isShown == true && rect() != null

  /** Returns where to fade out on its side when it is out of its view or under the composer, else null. */
  fun exit(): FlightExit? {
    val view = host?.takeIf { it.isShown } ?: return null
    val rect = rect() ?: return null
    val shown = FlightLists.shownRect(view)
    val forgiven = shown.bottom + COMPOSER_FORGIVENESS.toPx(view)
    return if (rect.center.y in shown.top..forgiven) null else FlightExit(view, rect, above = rect.center.y < shown.top)
  }

  /** Returns whether none of it is in its view, not even under the composer. */
  fun isOutOfView(): Boolean = host?.let { view -> rect()?.overlaps(view.windowRect()) == false } == true

  /** Returns whether this draws over [other]: below their common ancestor, the later child is on top. */
  fun drawsOver(other: FlightTargetNode): Boolean {
    val mine = host?.pathFromRoot() ?: return false
    val theirs = other.host?.pathFromRoot() ?: return true
    val split = mine.zip(theirs).indexOfFirst { (a, b) -> a !== b }
    val parent = mine.getOrNull(split - 1) as? ViewGroup ?: return false
    return parent.indexOfChild(mine[split]) > parent.indexOfChild(theirs[split])
  }
}

/** The message lists, for a reaction to a message that its list doesn't show. */
internal object FlightLists {
  /**
   * A list's view, how many px of its bottom the composer covers, and the side a message is on: 1 above what is shown,
   * -1 below, 0 shown, null without it.
   */
  class Entry(val view: View, val covered: () -> Float, val sideOf: (messageId: String) -> Int?)

  private val entries = ArrayList<Entry>()

  fun add(entry: Entry) {
    entries += entry
  }

  fun remove(entry: Entry) {
    entries -= entry
  }

  /** Returns where [view] shows its rows in the window: without what the composer covers of a list. */
  fun shownRect(view: View): Rect {
    val window = view.rootView.let { Rect(0f, 0f, it.width.toFloat(), it.height.toFloat()) }
    val rect = view.windowRect()
    val covered = entries.firstOrNull { it.view === view }?.covered?.invoke() ?: 0f
    return rect.copy(bottom = rect.bottom - covered).intersect(window)
  }

  /** Returns where [view] shows its rows in the window when it is a list. */
  fun listRect(view: View): Rect? = if (entries.any { it.view === view }) shownRect(view) else null

  /** Returns where [origin] fades out towards the message. None while a list shows it. */
  fun exit(messageId: String, origin: Rect): FlightExit? {
    val found = entries.filter { it.view.isShown }.mapNotNull { list -> list.sideOf(messageId)?.let { list.view to it } }
    if (found.any { (_, side) -> side == 0 }) return null
    return found.firstOrNull()?.let { (view, side) -> FlightExit(view, origin, above = side > 0) }
  }
}

private fun View.windowRect(): Rect {
  val (left, top) = IntArray(2).also(::getLocationInWindow)
  return Rect(Offset(left.toFloat(), top.toFloat()), Size(width.toFloat(), height.toFloat()))
}

/** How far under the composer a chip still counts as shown: 2 chips and its padding, so a new row lands. */
private val COMPOSER_FORGIVENESS = (REACTION_CHIP_HEIGHT * 2) + REACTION_CHIP_PADDING_VERTICAL

/** Returns this in px for [view]'s display. */
private fun Dp.toPx(view: View): Float = value * view.resources.displayMetrics.density

/** Longest way to an edge over which a flight fades out, in dp. */
private const val EXIT_FADE_DP = 120f

/**
 * Where a flight to something out of view ends: at the edge of what [view] shows, on its side, where it has faded out.
 * Read live, as the composer may move meanwhile.
 */
internal class FlightExit(private val view: View, private val to: Rect, private val above: Boolean) {
  val shown: Rect get() = FlightLists.shownRect(view)

  fun target(): Rect = Rect(Offset(to.left, if (above) shown.top else shown.bottom - to.height), to.size)

  /** How much of the flight from [origin] shows at [now]: nothing once it touches the edge, or before it crossed it. */
  fun alpha(origin: Rect, now: Rect): Float {
    val whole = room(origin)
    val fade = EXIT_FADE_DP * view.resources.displayMetrics.density
    val length = whole.coerceIn(-fade, fade)
    return if (length == 0f) 0f else (room(now) / length).coerceIn(0f, 1f)
  }

  /** Px left before [rect] touches the edge. Negative past it. */
  private fun room(rect: Rect): Float = shown.let { if (above) rect.top - it.top else it.bottom - rect.bottom }
}

private fun View.pathFromRoot(): List<View> = generateSequence(this) { it.parent as? View }.toList().asReversed()
