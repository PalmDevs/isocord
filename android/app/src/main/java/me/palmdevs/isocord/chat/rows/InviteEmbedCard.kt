package me.palmdevs.isocord.chat.rows

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.CARD_MAX_WIDTH

/** GuildInviteView.setBackgroundRectangleColor: 4dp corners. */
private val CARD_SHAPE = RoundedCornerShape(4.dp)

/** guild_invite_view.xml: 12dp padding. */
private val CARD_PADDING = 12.dp

/**
 * The card under a message with an invite link: a server's profile card (GuildProfileInviteView), or for an invite
 * that is resolving, expired, paused or refused the small GuildInviteView with a header, a title and a description.
 */
@Composable
fun InviteEmbedCard(invite: InviteEmbed, modifier: Modifier = Modifier) {
  val profile = invite.profile
  if (profile != null) InviteProfileCard(profile, modifier) else InviteStatusCard(invite, modifier)
}

@Composable
private fun InviteStatusCard(invite: InviteEmbed, modifier: Modifier) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Column(
    modifier
      .padding(top = 4.dp)
      .widthIn(max = CARD_MAX_WIDTH)
      .fillMaxWidth()
      .clip(CARD_SHAPE)
      .background(theme.embedBackground)
      .padding(CARD_PADDING),
  ) {
    if (invite.header.isNotEmpty()) {
      // setHeaderText: 12sp bold, in the subtle text colour, 8dp above the body.
      BasicText(
        invite.header,
        style = TextStyle(color = theme.textSubtle, fontFamily = fonts.sans, fontWeight = FontWeight.Bold, fontSize = 12.sp, lineHeight = 16.sp),
        modifier = Modifier.padding(bottom = if (invite.title != null) 8.dp else 0.dp),
      )
    }
    invite.title?.let { title ->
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
    }
    invite.subtitle?.let {
      BasicText(
        it,
        maxLines = 2,
        overflow = TextOverflow.Ellipsis,
        style = TextStyle(color = theme.textSubtle, fontFamily = fonts.sans, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 18.sp),
        modifier = Modifier.padding(top = 4.dp),
      )
    }
  }
}
