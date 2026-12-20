package me.palmdevs.isocord.chat.rows

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.LinearGradientShader
import androidx.compose.ui.graphics.Shader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.text.TextLayoutResult

/**
 * The username gradients of one text. Each is placed from the text's layout in [onTextLayout], outside the brush:
 * a layout query while a shader is built would build the shader again.
 */
class TextRuns {
  private val runs = mutableListOf<RunGradient>()

  /** Drops the gradients of the text built before. Call at the start of each build. */
  fun reset() = runs.clear()

  /** Returns a brush for the characters [start] to [end] of the text being built. */
  fun gradient(colors: List<Color>, start: Int, end: Int): RunGradient = RunGradient(colors, start, end).also(runs::add)

  fun onTextLayout(result: TextLayoutResult) = runs.forEach { it.place(result) }
}

/**
 * A username's gradient across its own run of characters. A span's brush otherwise spans the whole paragraph.
 * Spans the paragraph's width before the layout, and for a run that wraps.
 */
class RunGradient internal constructor(private val colors: List<Color>, private val start: Int, private val end: Int) :
  ShaderBrush() {
  /** The run's left and right edges. State, so the shader follows a new layout. */
  private var edges by mutableStateOf<Pair<Float, Float>?>(null)

  internal fun place(result: TextLayoutResult) {
    if (start >= end || end > result.layoutInput.text.length) return
    val first = result.getBoundingBox(start)
    val last = result.getBoundingBox(end - 1)
    edges = if (first.top == last.top) minOf(first.left, last.left) to maxOf(first.right, last.right) else null
  }

  override fun createShader(size: Size): Shader {
    val (left, right) = edges ?: (0f to size.width)
    return LinearGradientShader(Offset(left, 0f), Offset(right, 0f), colors)
  }
}
