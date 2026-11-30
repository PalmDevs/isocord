package me.palmdevs.isocord.expressions

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.createBitmap
import androidx.core.view.children
import androidx.core.view.isVisible
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

private const val TAG = "IsocordExpressionFlight"

/** Largest pixel dimension for a snapshot bitmap taken from a picker drawable. */
private const val MAX_SNAPSHOT_PX = 512

/** Returns the image this view or one inside it shows. */
internal fun View.shownImage(): ImageView? = when (this) {
  is ImageView -> if (isVisible && drawable != null) this else null
  is ViewGroup -> children.firstNotNullOfOrNull { it.shownImage() }
  else -> null
}

/**
 * Snapshots the current frame of [drawable] so disposing the picker grid mid-flight cannot blank it. [copy] one whose
 * bitmap is reused once its view goes.
 */
internal fun snapshotDrawable(drawable: Drawable?, maxPx: Int = MAX_SNAPSHOT_PX, copy: Boolean = false): ImageBitmap? {
  if (drawable == null) return null
  if (drawable is BitmapDrawable) {
    val src = drawable.bitmap ?: return null
    val hardware = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && src.config == Bitmap.Config.HARDWARE
    val soft = if (copy || hardware) {
      src.copy(Bitmap.Config.ARGB_8888, false) ?: return null
    } else {
      src
    }
    return soft.asImageBitmap()
  }
  val rawW = drawable.intrinsicWidth.takeIf { it > 0 } ?: maxPx
  val rawH = drawable.intrinsicHeight.takeIf { it > 0 } ?: maxPx
  val scale = min(1f, maxPx.toFloat() / max(rawW, rawH))
  val w = max(1, (rawW * scale).roundToInt())
  val h = max(1, (rawH * scale).roundToInt())
  val bitmap = createBitmap(w, h, Bitmap.Config.ARGB_8888)
  val canvas = Canvas(bitmap)
  val saved = drawable.copyBounds()
  return try {
    drawable.setBounds(0, 0, w, h)
    drawable.draw(canvas)
    bitmap.asImageBitmap()
  } catch (error: RuntimeException) {
    // Canvas throws IllegalArgumentException for a hardware bitmap and a plain RuntimeException for a recycled one.
    Log.w(TAG, "Skipped snapshot of drawable", error)
    null
  } finally {
    drawable.bounds = saved
  }
}
