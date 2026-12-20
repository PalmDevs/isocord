package me.palmdevs.isocord.core

import android.content.Context
import android.graphics.Canvas
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Shader
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.IsocordGradientViewManagerDelegate
import com.facebook.react.viewmanagers.IsocordGradientViewManagerInterface
import com.facebook.react.views.view.ReactViewGroup

/**
 * Paints its children with a horizontal gradient: Text's gradientColors, for enhanced role colours. Like the chat's
 * nameStyle, the gradient spans the text from its left edge to its right.
 */
class GradientView(context: Context) : ReactViewGroup(context) {
  private var colors = IntArray(0)
  private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN) }
  /** The edges the shader was built for. Null when the colours changed since. */
  private var shaderEdges: IntRange? = null

  fun setColors(value: ReadableArray?) {
    val next = IntArray(value?.size() ?: 0) { value!!.getInt(it) }
    if (next.contentEquals(colors)) return
    colors = next
    shaderEdges = null
    invalidate()
  }

  /** Returns the left and right edges of the children, or of this view without them. */
  private fun childEdges(): IntRange {
    if (childCount == 0) return 0..width
    var left = Int.MAX_VALUE
    var right = Int.MIN_VALUE
    for (index in 0 until childCount) {
      val child = getChildAt(index)
      left = minOf(left, child.left)
      right = maxOf(right, child.right)
    }
    return left..right
  }

  override fun dispatchDraw(canvas: Canvas) {
    if (colors.size < 2 || width <= 0 || height <= 0) {
      super.dispatchDraw(canvas)
      return
    }
    val edges = childEdges()
    if (edges != shaderEdges) {
      paint.shader = LinearGradient(edges.first.toFloat(), 0f, edges.last.toFloat(), 0f, colors, null, Shader.TileMode.CLAMP)
      shaderEdges = edges
    }
    // The children's pixels keep their coverage and take the gradient's colour.
    val right = width.toFloat()
    val bottom = height.toFloat()
    val saved = canvas.saveLayer(0f, 0f, right, bottom, null)
    super.dispatchDraw(canvas)
    canvas.drawRect(0f, 0f, right, bottom, paint)
    canvas.restoreToCount(saved)
  }
}

@ReactModule(name = GradientViewManager.NAME)
class GradientViewManager :
  ViewGroupManager<GradientView>(),
  IsocordGradientViewManagerInterface<GradientView> {
  private val delegate = IsocordGradientViewManagerDelegate(this)

  override fun getDelegate(): ViewManagerDelegate<GradientView> = delegate

  override fun getName(): String = NAME

  override fun createViewInstance(context: ThemedReactContext): GradientView = GradientView(context)

  override fun setColors(view: GradientView, value: ReadableArray?) = view.setColors(value)

  companion object {
    const val NAME = "IsocordGradientView"
  }
}
