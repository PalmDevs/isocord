package me.palmdevs.isocord.chat.rows

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatActions
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.CARD_MAX_WIDTH
import me.palmdevs.isocord.chat.media.cachedPainter

/** GuildInviteView.setBackgroundRectangleColor: 4dp corners. */
private val CARD_SHAPE = RoundedCornerShape(4.dp)

/** guild_invite_view.xml: a 64dp splash, 12dp padding, a 42dp server icon and a 16dp channel icon. */
private val SPLASH_HEIGHT = 64.dp
private val SPLASH_GAP = 8.dp
private val CARD_PADDING = 12.dp
private val ICON_SIZE = 42.dp
private val SUBTITLE_ICON_SIZE = 16.dp
private val DOT_SIZE = 8.dp

/** getEmbedThemeColors' thumbnailCornerRadius. */
private val ICON_CORNER = 15.dp

/** The Join button: 8dp corners like the message buttons, at least 40dp tall (DCDButton is a MaterialButton). */
private val BUTTON_SHAPE = RoundedCornerShape(8.dp)
private val BUTTON_MIN_HEIGHT = 40.dp

/**
 * The card under a message with an invite link (GuildInviteView, GuildInviteViewHolder): the server's splash,
 * a small header, its icon, name, channel and counts, and a Join button. Errors and an invite still resolving use
 * the same card with fewer parts. Tapping the card or the button reports [InviteEmbed.url].
 */
@Composable
fun InviteEmbedCard(invite: InviteEmbed, modifier: Modifier = Modifier) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val actions = LocalChatActions.current
  val url = invite.url
  Column(
    modifier
      .padding(top = 4.dp)
      .widthIn(max = CARD_MAX_WIDTH)
      .fillMaxWidth()
      .clip(CARD_SHAPE)
      .background(theme.embedBackground)
      .then(if (url != null) Modifier.chatPress(onClick = { actions.onLinkPress(url) }) else Modifier),
  ) {
    invite.splashUrl?.let { splash ->
      AsyncImage(
        model = splash,
        contentDescription = null,
        contentScale = ContentScale.Crop,
        modifier = Modifier.fillMaxWidth().height(SPLASH_HEIGHT),
      )
      Spacer(Modifier.height(SPLASH_GAP))
    }
    Column(Modifier.fillMaxWidth().padding(CARD_PADDING)) {
      if (invite.header.isNotEmpty()) {
        // setHeaderText: 12sp bold, in the subtle text colour, 8dp above the body.
        BasicText(
          invite.header,
          style = TextStyle(color = theme.textSubtle, fontFamily = fonts.sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, lineHeight = 16.sp),
          modifier = Modifier.padding(bottom = if (invite.title != null) 8.dp else 0.dp),
        )
      }
      invite.title?.let { InviteBody(invite, it) }
      invite.button?.let { label -> InviteButton(label, invite.disabled, url) }
    }
  }
}

/** The server's icon beside its name, channel and counts. */
@Composable
private fun InviteBody(invite: InviteEmbed, title: String) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val hasIcon = invite.thumbnailUrl != null || invite.thumbnailText != null
  Row(Modifier.fillMaxWidth()) {
    if (hasIcon) InviteIcon(invite)
    Column(Modifier.weight(1f).padding(start = if (hasIcon) 8.dp else 0.dp)) {
      // 16sp semibold, in red for an error.
      BasicText(
        title,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
        style = TextStyle(
          color = if (invite.error) theme.systemIconDanger else theme.headingPrimary,
          fontFamily = fonts.sans,
          fontWeight = FontWeight.SemiBold,
          fontSize = 16.sp,
          lineHeight = 20.sp,
        ),
      )
      invite.subtitle?.let { InviteSubtitle(it, invite.subtitleIcon, invite.error) }
      if (invite.online != null || invite.members != null) InviteCounts(invite.online, invite.members)
    }
  }
}

/** The server's icon, or its first letters on the muted backdrop when it has none. */
@Composable
private fun InviteIcon(invite: InviteEmbed) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val shape = RoundedCornerShape(ICON_CORNER)
  val base = Modifier.size(ICON_SIZE).clip(shape).background(theme.inviteThumbnailBackground)
  if (invite.thumbnailUrl != null) {
    AsyncImage(model = invite.thumbnailUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = base)
  } else {
    Box(base, contentAlignment = Alignment.Center) {
      BasicText(
        invite.thumbnailText.orEmpty(),
        maxLines = 1,
        style = TextStyle(color = theme.headingPrimary, fontFamily = fonts.sans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp),
      )
    }
  }
}

/** The channel's name after its type icon, or an error's description over two lines. */
@Composable
private fun InviteSubtitle(text: String, icon: String?, error: Boolean) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
    icon?.let { mentionIcon(it) }?.let { res ->
      Image(
        painter = cachedPainter(res),
        contentDescription = null,
        colorFilter = ColorFilter.tint(theme.textSubtle),
        modifier = Modifier.padding(end = 4.dp).size(SUBTITLE_ICON_SIZE),
      )
    }
    BasicText(
      text,
      maxLines = if (error) 2 else 1,
      overflow = TextOverflow.Ellipsis,
      style = TextStyle(color = theme.textSubtle, fontFamily = fonts.sans, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 18.sp),
    )
  }
}

/** "1,234 Online" with a green dot, then "5,678 Members" with a grey one. */
@Composable
private fun InviteCounts(online: String?, members: String?) {
  val theme = LocalChatTheme.current
  Row(Modifier.padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
    online?.let { InviteCount(it, theme.systemIconPositive, Modifier.padding(end = 8.dp)) }
    members?.let { InviteCount(it, theme.textMuted) }
  }
}

@Composable
private fun InviteCount(text: String, dot: Color, modifier: Modifier = Modifier) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Row(modifier, verticalAlignment = Alignment.CenterVertically) {
    Box(Modifier.padding(end = 4.dp).size(DOT_SIZE).background(dot, CircleShape))
    BasicText(
      text,
      maxLines = 1,
      style = TextStyle(color = theme.textSubtle, fontFamily = fonts.sans, fontWeight = FontWeight.SemiBold, fontSize = 12.sp, lineHeight = 16.sp),
    )
  }
}

/** Join in the connected green, or the muted look once joined. */
@Composable
private fun InviteButton(label: String, disabled: Boolean, url: String?) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val actions = LocalChatActions.current
  Box(
    contentAlignment = Alignment.Center,
    modifier = Modifier
      .padding(top = 8.dp)
      .fillMaxWidth()
      .heightIn(min = BUTTON_MIN_HEIGHT)
      .clip(BUTTON_SHAPE)
      .background(if (disabled) theme.inviteJoinedBackground else theme.controlConnected)
      .then(if (url != null) Modifier.chatPress(onClick = { actions.onLinkPress(url) }) else Modifier),
  ) {
    BasicText(
      label,
      maxLines = 1,
      style = TextStyle(
        color = if (disabled) theme.inviteJoinedText else theme.controlConnectedText,
        fontFamily = fonts.sans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 18.sp,
      ),
    )
  }
}
