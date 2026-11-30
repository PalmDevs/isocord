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

  /** Returns whether this draws over [other]: below their common ancestor, the later child is on top. */
  fun drawsOver(other: FlightTargetNode): Boolean {
    val mine = host?.pathFromRoot() ?: return false
    val theirs = other.host?.pathFromRoot() ?: return true
    val split = mine.zip(theirs).indexOfFirst { (a, b) -> a !== b }
    val parent = mine.getOrNull(split - 1) as? ViewGroup ?: return false
    return parent.indexOfChild(mine[split]) > parent.indexOfChild(theirs[split])
  }
}

private fun View.pathFromRoot(): List<View> = generateSequence(this) { it.parent as? View }.toList().asReversed()
