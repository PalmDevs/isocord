package me.palmdevs.isocord.core

import android.graphics.drawable.Drawable
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Sets the bounds to the image fitted into the square at ([left], [top]), centred and at its own aspect ratio.
 * Skips an unchanged bounds, since setBounds invalidates the drawable and an animated one then redraws.
 */
fun Drawable.fitBounds(left: Int, top: Int, side: Int) {
  val width = intrinsicWidth
  val height = intrinsicHeight
  val scale = if (width > 0 && height > 0) side.toFloat() / max(width, height) else 0f
  val w = if (scale > 0f) (width * scale).roundToInt() else side
  val h = if (scale > 0f) (height * scale).roundToInt() else side
  val x = left + (side - w) / 2
  val y = top + (side - h) / 2
  if (bounds.left != x || bounds.top != y || bounds.right != x + w || bounds.bottom != y + h) setBounds(x, y, x + w, y + h)
}
