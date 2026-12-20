package me.palmdevs.isocord.chat.rows

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import me.palmdevs.isocord.R
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatActions
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.cachedPainter

/** ChatBeginningRow styles: ctaLabel's marginLeft, and ctaAddRoles' paddingRight after the first link. */
private val LINK_LABEL_START = 8.dp
private val LINK_GAP = 24.dp

/** ChannelAccessInfo's section: radius sm (8), 8 above and below, 16 inside. */
private val ACCESS_SHAPE = RoundedCornerShape(8.dp)

/** The drawable of a LinkManageButtons icon: the members header icon, or the pencil. */
private fun linkIcon(name: String): Int? = when (name) {
  "members" -> R.drawable.welcome_members
  "pencil" -> R.drawable.welcome_pencil
  else -> null
}

/**
 * A server channel's LinkManageButtons and ChannelAccessInfo, under the welcome row's subtitle. Edit channel is a
 * secondary button here, after the links.
 */
@Composable
internal fun GuildWelcomeExtras(row: ChatRow.Welcome) {
  if (row.links.isNotEmpty() || row.actions.isNotEmpty()) {
    FlowRow(
      horizontalArrangement = Arrangement.spacedBy(LINK_GAP),
      verticalArrangement = Arrangement.spacedBy(8.dp),
      itemVerticalAlignment = Alignment.CenterVertically,
      modifier = Modifier.padding(bottom = 16.dp),
    ) {
      row.links.forEach { ManageLink(it) }
      row.actions.forEach { WelcomeButton(it) }
    }
  }
  row.access?.let { AccessInfo(it) }
}

/** A LinkManageButtons button: a 16dp icon and a body-sm/medium label in the link colour. */
@Composable
private fun ManageLink(link: WelcomeLink) {
  val theme = LocalChatTheme.current
  val actions = LocalChatActions.current
  Row(
    verticalAlignment = Alignment.CenterVertically,
    modifier = Modifier
      .chatPress(onClick = { actions.onLinkPress(link.url) })
      .semantics { role = Role.Button },
  ) {
    linkIcon(link.icon)?.let {
      Image(
        painter = cachedPainter(it),
        contentDescription = null,
        colorFilter = ColorFilter.tint(theme.textLink),
        modifier = Modifier.size(16.dp),
      )
    }
    BasicText(
      text = link.text,
      style = welcomeTextStyle(theme.textLink, 14.sp, 18.sp, FontWeight.Medium),
      modifier = Modifier.padding(start = LINK_LABEL_START),
    )
  }
}

/** ChannelAccessInfo: "Who can access:" over the card. A tap on the card opens who can access. */
@Composable
private fun AccessInfo(access: WelcomeAccess) {
  val theme = LocalChatTheme.current
  val actions = LocalChatActions.current
  BasicText(
    text = access.label,
    style = welcomeTextStyle(theme.textDefault, 14.sp, 18.sp, FontWeight.Medium),
  )
  Row(
    verticalAlignment = Alignment.CenterVertically,
    modifier = Modifier
      .padding(top = 8.dp, bottom = 16.dp)
      .fillMaxWidth()
      .clip(ACCESS_SHAPE)
      .background(theme.accessBackground)
      .chatPress(onClick = { actions.onLinkPress(access.url) })
      .semantics { role = Role.Button }
      .padding(16.dp),
  ) {
    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
      val owner = access.owner
      if (owner != null) OwnerOnly(owner) else AccessCounts(access)
    }
    Image(
      painter = cachedPainter(R.drawable.access_arrow),
      contentDescription = null,
      colorFilter = ColorFilter.tint(theme.textDefault),
      modifier = Modifier.size(20.dp),
    )
  }
}

/** The owner alone: a 24dp avatar, their tag (body-sm/semibold) over the note (body-xs/medium). */
@Composable
private fun OwnerOnly(owner: WelcomeOwner) {
  val theme = LocalChatTheme.current
  AsyncImage(
    model = owner.avatarUrl,
    contentDescription = null,
    modifier = Modifier.padding(end = 8.dp).size(24.dp).clip(CircleShape),
  )
  Column {
    BasicText(owner.name, style = welcomeTextStyle(theme.textDefault, 14.sp, 18.sp, FontWeight.SemiBold))
    BasicText(owner.note, style = welcomeTextStyle(theme.textDefault, 12.sp, 16.sp, FontWeight.Medium))
  }
}

/** renderCounts: the group icon and member count, then the shield and role count, each sm and 12 apart. */
@Composable
private fun AccessCounts(access: WelcomeAccess) {
  access.members?.let { AccessCount(R.drawable.access_group, it) }
  access.roles?.let { AccessCount(R.drawable.access_shield, it) }
}

@Composable
private fun AccessCount(icon: Int, text: String) {
  val theme = LocalChatTheme.current
  Image(
    painter = cachedPainter(icon),
    contentDescription = null,
    colorFilter = ColorFilter.tint(theme.textDefault),
    modifier = Modifier.padding(end = 6.dp).size(16.dp),
  )
  BasicText(
    text = text,
    style = welcomeTextStyle(theme.textDefault, 14.sp, 18.sp, FontWeight.Medium),
    modifier = Modifier.padding(end = 12.dp),
  )
}

@Composable
private fun welcomeTextStyle(color: Color, size: TextUnit, lineHeight: TextUnit, weight: FontWeight) = TextStyle(
  color = color,
  fontFamily = LocalChatFonts.current.sans,
  fontWeight = weight,
  fontSize = size,
  lineHeight = lineHeight,
)
