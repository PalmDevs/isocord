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

  /** Returns where to leave the window on its side when it is out of its view, else null. */
  fun exit(): Rect? {
    val view = host?.takeIf { it.isShown } ?: return null
    val rect = rect() ?: return null
    val shown = view.windowRect().intersect(view.rootView.let { Rect(0f, 0f, it.width.toFloat(), it.height.toFloat()) })
    if (rect.overlaps(shown)) return null
    return rect.movedOut(view, above = rect.center.y < shown.center.y)
  }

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
  /** A list's view and the side a message is on: 1 above what is shown, -1 below, 0 shown, null without it. */
  class Entry(val view: View, val sideOf: (messageId: String) -> Int?)

  private val entries = ArrayList<Entry>()

  fun add(entry: Entry) {
    entries += entry
  }

  fun remove(entry: Entry) {
    entries -= entry
  }

  /** Returns where [origin] leaves the window towards the message. None while a list shows it. */
  fun exit(messageId: String, origin: Rect): Rect? {
    val found = entries.filter { it.view.isShown }.mapNotNull { list -> list.sideOf(messageId)?.let { list.view to it } }
    if (found.any { (_, side) -> side == 0 }) return null
    return found.firstOrNull()?.let { (view, side) -> origin.movedOut(view, above = side > 0) }
  }
}

private fun View.windowRect(): Rect {
  val (left, top) = IntArray(2).also(::getLocationInWindow)
  return Rect(Offset(left.toFloat(), top.toFloat()), Size(width.toFloat(), height.toFloat()))
}

/** Moves it straight up or down past the edge of the window [view] is in. */
private fun Rect.movedOut(view: View, above: Boolean): Rect =
  Rect(Offset(left, if (above) -2 * height else view.rootView.height + height), size)

private fun View.pathFromRoot(): List<View> = generateSequence(this) { it.parent as? View }.toList().asReversed()
