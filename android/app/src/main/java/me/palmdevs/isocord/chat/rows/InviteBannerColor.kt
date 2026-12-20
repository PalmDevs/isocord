package me.palmdevs.isocord.chat.rows

import android.content.Context
import android.util.LruCache
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalContext
import androidx.core.graphics.ColorUtils
import androidx.palette.graphics.Palette
import coil3.SingletonImageLoader
import coil3.request.ImageRequest
import coil3.request.SuccessResult
import coil3.request.allowHardware
import coil3.toBitmap
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** DominantColor.getPrimaryColorsForBitmap. The reference's ColorCutQuantizer is the one in Palette. */
private const val ICON_COLORS = 5

/** getProfilePrimaryColor: the icon's colour is read at this size. */
private const val ICON_PX = 64

/** getBackgroundForProfile's brightenColor and darkenColor by 0.8: chroma's Lab step of 18 per unit. */
private const val BANNER_LIGHTNESS_SHIFT = 0.8 * 18

private const val MAX_LIGHTNESS = 100.0

private const val MAX_ICON_COLORS = 100

/** Each icon's colour, by URL. */
private val iconColors = LruCache<String, Int>(MAX_ICON_COLORS)

/** getBackgroundForProfile: [color], then a brighter one on a dark theme and a darker one on a light theme. */
internal fun bannerGradient(color: Color, dark: Boolean): List<Color> {
  val lab = DoubleArray(3)
  ColorUtils.colorToLAB(color.toArgb(), lab)
  val lightness = lab[0] + if (dark) BANNER_LIGHTNESS_SHIFT else -BANNER_LIGHTNESS_SHIFT
  return listOf(color, Color(ColorUtils.LABToColor(lightness.coerceIn(0.0, MAX_LIGHTNESS), lab[1], lab[2])))
}

/** getProfilePrimaryColor: the main colour of the icon at [url]. Null until it loads, and without one. */
@Composable
internal fun rememberIconColor(url: String?): Color? {
  val context = LocalContext.current
  var color by remember(url) { mutableStateOf(url?.let(iconColors::get)) }
  LaunchedEffect(url) {
    if (url != null && color == null) color = cachedIconColor(context, url)
  }
  return color?.let { Color(it) }
}

/** getProfilePrimaryColor: the main colour of the icon at [url], from the cache when known. Null without one. */
internal suspend fun cachedIconColor(context: Context, url: String): Int? =
  iconColors.get(url) ?: iconColor(context, url)?.also { iconColors.put(url, it) }

private suspend fun iconColor(context: Context, url: String): Int? {
  val request = ImageRequest.Builder(context).data(url).size(ICON_PX).allowHardware(false).build()
  val image = (SingletonImageLoader.get(context).execute(request) as? SuccessResult)?.image ?: return null
  return withContext(Dispatchers.Default) {
    Palette.from(image.toBitmap()).maximumColorCount(ICON_COLORS).generate().swatches.firstOrNull()?.rgb
  }
}
