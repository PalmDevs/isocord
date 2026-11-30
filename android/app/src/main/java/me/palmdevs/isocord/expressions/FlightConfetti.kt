package me.palmdevs.isocord.expressions

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.clipRect
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.core.graphics.scale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.random.Random

// Our own, not in the reference: small copies of a super reaction's emoji, dropped along its flight or off its chip.

/** Time between two pieces. */
private const val PIECE_INTERVAL_MS = 12f

/** Longest side of the image the pieces are drawn from. */
private const val PIECE_IMAGE_PX = 48

private val PIECE_MIN_SIZE = 6.dp
private val PIECE_MAX_SIZE = 11.dp

/** A piece's speed away from the emoji, in dp per second, and its fall, in dp per second squared. */
private const val PIECE_MIN_SPEED = 40f
private const val PIECE_MAX_SPEED = 120f
private const val PIECE_GRAVITY = 180f

private const val PIECE_MIN_LIFE_MS = 350f
private const val PIECE_MAX_LIFE_MS = 600f

/** Fastest turn either way, in degrees per second. */
private const val PIECE_MAX_SPIN = 360f

/** Share of its size a piece loses by the end. */
private const val PIECE_SHRINK = 0.4f

/** One piece, from the window point [start]. Its speed is in dp per second. */
private class Piece(val start: Offset, val bornMs: Float) {
  private val direction = Random.nextFloat() * 2 * PI.toFloat()
  private val speed = between(PIECE_MIN_SPEED, PIECE_MAX_SPEED)
  val speedX = cos(direction) * speed
  val speedY = sin(direction) * speed
  val lifeMs = between(PIECE_MIN_LIFE_MS, PIECE_MAX_LIFE_MS)
  val angle = Random.nextFloat() * 360
  val spin = between(-PIECE_MAX_SPIN, PIECE_MAX_SPIN)
  val size = between(PIECE_MIN_SIZE.value, PIECE_MAX_SIZE.value).dp
}

private fun between(from: Float, to: Float) = from + Random.nextFloat() * (to - from)

/**
 * Confetti made of an [emoji], off the window rect [from] says it is in. [burst] pieces come at once, and more until
 * [done]. Gone once every piece faded out. Drawn inside [bounds], when there are any.
 */
internal class FlightConfetti(
  emoji: ImageBitmap,
  private val from: () -> Rect,
  private val bounds: () -> Rect?,
  private val done: () -> Boolean,
  private val burst: Int = 0,
) {
  private val image = emoji.fitted()
  private val pieces = ArrayList<Piece>()

  /** Read while drawing, so a frame only redraws. */
  private var timeMs by mutableLongStateOf(0L)

  suspend fun run() {
    val began = withFrameNanos { it }
    var dropped = 0
    repeat(burst) { pieces += Piece(from().randomPoint(), 0f) }
    while (!done() || pieces.isNotEmpty()) {
      val ms = (withFrameNanos { it } - began) / 1_000_000f
      pieces.removeAll { ms - it.bornMs >= it.lifeMs }
      while (!done() && dropped * PIECE_INTERVAL_MS <= ms) {
        pieces += Piece(from().randomPoint(), ms)
        dropped++
      }
      timeMs = ms.toLong()
    }
  }

  fun DrawScope.draw(offsetX: Int, offsetY: Int) {
    val bounds = bounds() ?: return drawPieces(offsetX, offsetY)
    clipRect(top = bounds.top - offsetY, bottom = bounds.bottom - offsetY) { drawPieces(offsetX, offsetY) }
  }

  private fun DrawScope.drawPieces(offsetX: Int, offsetY: Int) {
    val ms = timeMs.toFloat()
    for (piece in pieces) {
      val age = (ms - piece.bornMs).coerceAtLeast(0f)
      val left = (1 - age / piece.lifeMs).coerceIn(0f, 1f)
      val s = age / 1000
      val x = piece.start.x - offsetX + (piece.speedX * s).dp.toPx()
      val y = piece.start.y - offsetY + (piece.speedY * s + PIECE_GRAVITY * s * s / 2).dp.toPx()
      val size = piece.size.toPx() * (1 - PIECE_SHRINK * (1 - left)) / max(image.width, image.height)
      val fit = IntSize((image.width * size).roundToInt().coerceAtLeast(1), (image.height * size).roundToInt().coerceAtLeast(1))
      withTransform({
        translate(x, y)
        rotate(piece.angle + piece.spin * s, Offset.Zero)
      }) {
        drawImage(image, dstOffset = IntOffset(-fit.width / 2, -fit.height / 2), dstSize = fit, alpha = left)
      }
    }
  }
}

/** Somewhere on the emoji. */
private fun Rect.randomPoint() = Offset(between(left, right), between(top, bottom))

/** Returns it at [PIECE_IMAGE_PX]. Drawn this small from the full image, it would shimmer. */
private fun ImageBitmap.fitted(): ImageBitmap {
  val ratio = PIECE_IMAGE_PX.toFloat() / max(width, height)
  if (ratio >= 1f) return this
  return asAndroidBitmap()
    .scale((width * ratio).roundToInt().coerceAtLeast(1), (height * ratio).roundToInt().coerceAtLeast(1))
    .asImageBitmap()
}

@Composable
internal fun Confetti(confetti: FlightConfetti, offsetX: Int, offsetY: Int) {
  LaunchedEffect(confetti) {
    confetti.run()
    ExpressionFlightRegistry.confetti.remove(confetti)
  }
  Canvas(Modifier.fillMaxSize()) { with(confetti) { draw(offsetX, offsetY) } }
}
