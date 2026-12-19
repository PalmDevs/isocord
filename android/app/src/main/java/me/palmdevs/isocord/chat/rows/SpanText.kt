package me.palmdevs.isocord.chat.rows

import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalViewConfiguration
import androidx.compose.ui.platform.ViewConfiguration
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.DpSize
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme

/** Inline emoji over the font size: slightly taller than the letters. */
internal const val INLINE_EMOJI_SCALE = 1.25f

/**
 * Hosts text with [androidx.compose.ui.text.LinkAnnotation]s, so a link takes taps only on its own characters.
 * Compose grows a link under 48 dp to the minimum touch target. That ignores the link's clip shape.
 * So a link wrapped over two lines took taps in its whole bounding box. The reference's spans hit per character.
 */
@Composable
internal fun ExactLinkTaps(content: @Composable () -> Unit) {
  val base = LocalViewConfiguration.current
  val exact = remember(base) { object : ViewConfiguration by base { override val minimumTouchTargetSize = DpSize.Zero } }
  CompositionLocalProvider(LocalViewConfiguration provides exact, content = content)
}

/**
 * Inline markup spans (mentions, emoji, links) as one [BasicText], optionally after a [prefix].
 * Links and spoilers only react when [onLink] is given.
 */
@Composable
fun SpanText(
  spans: List<Span>,
  style: TextStyle,
  maxLines: Int = Int.MAX_VALUE,
  prefix: AnnotatedString? = null,
  onLink: ((String) -> Unit)? = null,
  modifier: Modifier = Modifier,
  onTextLayout: (TextLayoutResult) -> Unit = {},
) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val density = LocalDensity.current
  var spoilersRevealed by remember(spans) { mutableStateOf(false) }
  val text = remember(spans, prefix, theme, style.fontSize, spoilersRevealed, density) {
    val body = buildSpanText(
      spans, theme, fonts, style.fontSize, null, spoilersRevealed, density,
      onLink = onLink,
      onSpoiler = if (onLink != null) ({ spoilersRevealed = true }) else null,
    )
    if (prefix == null) body else buildAnnotatedString { append(prefix); append(body) }
  }
  val inline = spanInlineContent(spans, style.fontSize * INLINE_EMOJI_SCALE, theme, style.lineHeight)
  val layout = remember { arrayOfNulls<TextLayoutResult>(1) }
  ExactLinkTaps {
    BasicText(
      text = text,
      inlineContent = inline,
      maxLines = maxLines,
      overflow = TextOverflow.Ellipsis,
      style = style,
      modifier = if (onLink == null) modifier else modifier.emojiTaps(text, { layout[0] }) { if (it == SPOILER_TAG) spoilersRevealed = true else onLink(it) },
      onTextLayout = {
        layout[0] = it
        onTextLayout(it)
      },
    )
  }
}
