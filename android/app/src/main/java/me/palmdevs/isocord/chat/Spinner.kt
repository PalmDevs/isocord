package me.palmdevs.isocord.chat

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp

private const val TURN_MS = 900

/** A turning arc, as large as [modifier] makes it. */
@Composable
internal fun Spinner(color: Color, modifier: Modifier) {
  val angle by rememberInfiniteTransition(label = "spinner").animateFloat(
    initialValue = 0f,
    targetValue = 360f,
    animationSpec = infiniteRepeatable(tween(TURN_MS, easing = LinearEasing)),
    label = "angle",
  )
  Canvas(modifier) {
    drawArc(
      color = color,
      startAngle = angle,
      sweepAngle = 270f,
      useCenter = false,
      style = Stroke(width = size.minDimension / 8, cap = StrokeCap.Round),
    )
  }
}
