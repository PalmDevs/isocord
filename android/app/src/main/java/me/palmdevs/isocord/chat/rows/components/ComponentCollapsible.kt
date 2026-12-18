package me.palmdevs.isocord.chat.rows.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.palmdevs.isocord.R
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.cachedPainter
import me.palmdevs.isocord.chat.rows.COMPONENT_GAP
import me.palmdevs.isocord.chat.rows.Component

/** The chevron's turn when open: from pointing right to pointing down. */
private const val OPEN_ROTATION = 90f

/** The API's limits: one line of label, two of description. */
private const val DESCRIPTION_LINES = 2

/**
 * Collapsible (newer than the reference): each item a header that opens and closes its components in place. Several
 * can be open. The state is the user's own and sends nothing.
 */
@Composable
internal fun ComponentCollapsible(c: Component, child: @Composable (Component) -> Unit) {
  Column(verticalArrangement = Arrangement.spacedBy(COMPONENT_GAP)) {
    c.children.forEachIndexed { index, item -> key(index) { CollapsibleItem(item, child) } }
  }
}

@Composable
private fun CollapsibleItem(item: Component, child: @Composable (Component) -> Unit) {
  // Saveable: the chat list keeps it while the message scrolls out of view.
  var expanded by rememberSaveable { mutableStateOf(item.expanded) }
  val turn by animateFloatAsState(if (expanded) OPEN_ROTATION else 0f, label = "chevron")
  Column {
    CollapsibleHeader(item, turn, Modifier.chatPress(onClick = { expanded = !expanded }))
    AnimatedVisibility(
      visible = expanded,
      enter = expandVertically(expandFrom = Alignment.Top) + fadeIn(),
      exit = shrinkVertically(shrinkTowards = Alignment.Top) + fadeOut(),
    ) {
      Column(Modifier.padding(top = COMPONENT_GAP), verticalArrangement = Arrangement.spacedBy(COMPONENT_GAP)) {
        item.children.forEach { child(it) }
      }
    }
  }
}

/** The label, the description under it, and the chevron at the end. */
@Composable
private fun CollapsibleHeader(item: Component, turn: Float, modifier: Modifier) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Row(
    verticalAlignment = Alignment.CenterVertically,
    modifier = modifier.fillMaxWidth().semantics { role = Role.Button },
  ) {
    Column(Modifier.weight(1f)) {
      BasicText(
        item.label.orEmpty(),
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        style = TextStyle(color = theme.textStrong, fontFamily = fonts.sans, fontWeight = FontWeight.Medium, fontSize = 16.sp, lineHeight = 20.sp),
      )
      item.description?.let {
        BasicText(
          it,
          maxLines = DESCRIPTION_LINES,
          overflow = TextOverflow.Ellipsis,
          style = TextStyle(color = theme.textMuted, fontFamily = fonts.sans, fontSize = 12.sp, lineHeight = 16.sp),
        )
      }
    }
    Image(
      painter = cachedPainter(R.drawable.component_chevron_small_right),
      contentDescription = null,
      colorFilter = ColorFilter.tint(theme.textStrong),
      modifier = Modifier.padding(start = 8.dp).size(20.dp).rotate(turn),
    )
  }
}
