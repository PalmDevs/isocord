package me.palmdevs.isocord.chat.rows

import android.view.animation.OvershootInterpolator
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.util.lerp
import kotlin.math.roundToInt

/** ReactionView's anim_slide_*: config_longAnimTime, with interpolator_minor_overshoot's tension. */
private const val ROLL_MS = 500
private val MINOR_OVERSHOOT = OvershootInterpolator(0.5f).let { Easing(it::getInterpolation) }

/** A count and, while it rolls, the one it rolls [from]. */
private class Roll(count: Int) {
  var shown by mutableStateOf(count)
    private set
  var from by mutableStateOf<Int?>(null)
    private set
  val progress = Animatable(1f)

  suspend fun rollTo(count: Int) {
    if (count == shown) {
      from = null
      return
    }
    progress.snapTo(0f)
    from = shown
    shown = count
    progress.animateTo(1f, tween(ROLL_MS, easing = MINOR_OVERSHOOT))
    from = null
  }
}

/**
 * ReactionView.configureCount: a new count slides in from below, or from above when it is lower. Departure: each
 * digit is its own wheel, and only those that changed turn. The wheels exist only while they turn.
 */
@Composable
internal fun RollingCount(count: Int, style: TextStyle, modifier: Modifier = Modifier) {
  val roll = remember { Roll(count) }
  LaunchedEffect(count) { roll.rollTo(count) }
  val from = roll.from
  if (from == null) {
    BasicText(text = roll.shown.toString(), style = style, modifier = modifier)
    return
  }
  val old = from.toString()
  val new = roll.shown.toString()
  Row(modifier) {
    // Digits line up from the right: a place one of the two counts lacks rolls from or to nothing.
    for (place in maxOf(old.length, new.length) downTo 1) {
      val before = old.digitAt(place)
      val after = new.digitAt(place)
      if (before == after) {
        BasicText(text = after, style = style)
      } else {
        DigitWheel(before, after, up = roll.shown > from, roll, style)
      }
    }
  }
}

/** Returns the digit [place] places from the right, or nothing past the first one. */
private fun String.digitAt(place: Int) = getOrNull(length - place)?.toString().orEmpty()

@Composable
private fun DigitWheel(before: String, after: String, up: Boolean, roll: Roll, style: TextStyle) {
  Layout(
    content = {
      BasicText(text = before, style = style)
      BasicText(text = after, style = style)
    },
    modifier = Modifier.clipToBounds(),
  ) { measurables, _ ->
    val (leaving, entering) = measurables.map { it.measure(Constraints()) }
    // Measured again each frame only where the width changes, so the chip grows and shrinks with it.
    val width = if (leaving.width == entering.width) {
      entering.width
    } else {
      lerp(leaving.width, entering.width, roll.progress.value.coerceIn(0f, 1f))
    }
    val height = maxOf(leaving.height, entering.height)
    val direction = if (up) 1 else -1
    layout(width, height) {
      val turned = roll.progress.value
      leaving.place(0, (-direction * turned * height).roundToInt())
      entering.place(0, (direction * (1f - turned) * height).roundToInt())
    }
  }
}
