package me.palmdevs.isocord.chat.rows

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatActions
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.cachedPainter

/*
 * GuildProfileInviteView (guild_profile_invite_view.xml): a 375dp card with a 16dp radius and a 1dp border, a banner
 * 25:6 and at least 72dp tall, a 70dp avatar centred on the banner's bottom edge, then the name, counts, date,
 * description, roles and the button, each 16dp from the sides.
 */
private val CARD_SHAPE = RoundedCornerShape(16.dp)
private val CARD_MAX_WIDTH = 375.dp
private val CARD_BORDER = 1.dp
private const val BANNER_HEIGHT_RATIO = 6f / 25f
private val BANNER_MIN_HEIGHT = 72.dp
private val AVATAR_CONTAINER = 70.dp
private val AVATAR_RING = 3.dp
private val AVATAR_CORNER = 16.dp
private val SIDE = 16.dp
private val BADGE_SIZE = 16.dp
private val DOT_SIZE = 8.dp
private const val COUNT_MAX_WIDTH_FRACTION = 0.4f

/** The description is three lines, over a 40dp fade at its end when it is cut. */
private const val BODY_MAX_LINES = 3
private val BODY_FADE_HEIGHT = 40.dp
private const val BODY_FADE_ALPHA = 0.9f

/** DCDButton as the card sets it up: 8dp padding, a 20dp corner radius. */
private val BUTTON_SHAPE = RoundedCornerShape(20.dp)
private val BUTTON_PADDING = 8.dp
private val PREVIEW_GAP = 8.dp

/** GuildProfileInviteRoleView: 6dp padding, 8dp corners, a 12dp dot, a 16dp icon, 12sp name. */
private val ROLE_SHAPE = RoundedCornerShape(8.dp)
private val ROLE_PADDING = 6.dp
private val ROLE_DOT_SIZE = 12.dp
private val ROLE_ICON_SIZE = 16.dp
private val ROLE_GAP = 4.dp
private val ROLE_MARGIN = 8.dp

/** The card of an invite to a server. A tap opens the server's profile sheet, the button joins (handleTapInviteEmbed). */
@Composable
fun InviteProfileCard(profile: InviteProfile, modifier: Modifier = Modifier) {
  val theme = LocalChatTheme.current
  val actions = LocalChatActions.current
  BoxWithConstraints(
    modifier
      .padding(top = 4.dp)
      .widthIn(max = CARD_MAX_WIDTH)
      .fillMaxWidth()
      .clip(CARD_SHAPE)
      .background(theme.inviteBackground)
      .border(CARD_BORDER, theme.separator, CARD_SHAPE)
      .chatPress(onClick = { actions.onLinkPress(profile.profileUrl) }),
  ) {
    val bannerHeight = maxOf(BANNER_MIN_HEIGHT, (maxWidth - CARD_BORDER * 2) * BANNER_HEIGHT_RATIO)
    val countWidth = maxWidth * COUNT_MAX_WIDTH_FRACTION
    Column(Modifier.fillMaxWidth()) {
      BannerWithAvatar(profile, bannerHeight)
      NameRow(profile)
      if (profile.online != null || profile.members != null) CountsRow(profile, countWidth)
      profile.established?.let { InviteText(it, theme.textMuted, Modifier.padding(horizontal = SIDE)) }
      profile.body?.takeIf { it.isNotEmpty() }?.let { Body(it, profile.overflow) }
      if (profile.roles.isNotEmpty()) Roles(profile)
      AcceptButton(profile)
      profile.preview?.let { PreviewButton(it, profile.previewUrl) }
    }
  }
}

/** The banner (the profile's image over the gradient), with the avatar half over its bottom edge. */
@Composable
private fun BannerWithAvatar(profile: InviteProfile, height: Dp) {
  val theme = LocalChatTheme.current
  val icon = rememberIconColor(profile.iconColorUrl.takeIf { profile.bannerColor == null })
  val color = profile.bannerColor ?: icon ?: if (theme.dark) profile.bannerDefault.dark else profile.bannerDefault.light
  val colors = remember(color, theme.dark) { bannerGradient(color, theme.dark) }
  val topShape = RoundedCornerShape(topStart = AVATAR_CORNER, topEnd = AVATAR_CORNER)
  Box(Modifier.fillMaxWidth()) {
    val banner = Modifier.padding(CARD_BORDER).fillMaxWidth().height(height).clip(topShape)
    // The gradient runs corner to corner (GradientDrawable.Orientation.TL_BR). It stays for an image that doesn't load.
    Box(banner.background(Brush.linearGradient(colors, start = Offset.Zero, end = Offset.Infinite))) {
      profile.splashUrl?.let {
        AsyncImage(it, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.fillMaxSize())
      }
    }
    Avatar(profile, Modifier.align(Alignment.BottomStart).padding(start = SIDE).offset(y = AVATAR_CONTAINER / 2 - CARD_BORDER))
  }
  // The name starts below the whole avatar.
  Spacer(Modifier.height(AVATAR_CONTAINER / 2 - CARD_BORDER))
}

/** The server's icon in a ring of the card's colour, or its first letters on the muted backdrop. */
@Composable
private fun Avatar(profile: InviteProfile, modifier: Modifier) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  val ring = RoundedCornerShape(AVATAR_CORNER)
  Box(modifier.size(AVATAR_CONTAINER).clip(ring).background(theme.inviteBackground).padding(AVATAR_RING)) {
    val inner = Modifier.fillMaxSize().clip(ring).background(theme.inviteAvatarBackground)
    if (profile.thumbnailUrl != null) {
      AsyncImage(profile.thumbnailUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = inner)
    } else {
      Box(inner, contentAlignment = Alignment.Center) {
        BasicText(
          profile.thumbnailText.orEmpty(),
          maxLines = 1,
          style = TextStyle(color = theme.headingPrimary, fontFamily = fonts.sans, fontWeight = FontWeight.Normal, fontSize = 14.sp),
        )
      }
    }
  }
}

/** The name (16sp semibold) and the badge after it. */
@Composable
private fun NameRow(profile: InviteProfile) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Row(Modifier.fillMaxWidth().padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
    BasicText(
      profile.title,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      style = TextStyle(color = theme.headingPrimary, fontFamily = fonts.sans, fontWeight = FontWeight.SemiBold, fontSize = 16.sp),
      modifier = Modifier.weight(1f, fill = false).padding(start = SIDE),
    )
    profile.badge?.let { badge -> Badge(badge, profile.badgePremium, Modifier.padding(start = 4.dp).size(BADGE_SIZE)) }
    Spacer(Modifier.size(SIDE))
  }
}

/**
 * GuildBadgeV2 and GuildBadgeImageSource.resolveImageSource: the boosted image, else the light or dark one. The
 * discoverable badge is the two-tone web badge in the inverted badge colours.
 */
@Composable
private fun Badge(badge: InviteBadge, premium: Boolean, modifier: Modifier) {
  val theme = LocalChatTheme.current
  val image = when (badge) {
    InviteBadge.VERIFIED -> GuildBadgeImages.VERIFIED
    InviteBadge.PARTNERED -> GuildBadgeImages.PARTNERED
    InviteBadge.COMMUNITY -> when {
      premium -> GuildBadgeImages.COMMUNITY_PREMIUM
      theme.dark -> GuildBadgeImages.COMMUNITY_DARK
      else -> GuildBadgeImages.COMMUNITY_LIGHT
    }
    InviteBadge.DISCOVERABLE -> null
  }
  if (image != null) {
    Image(cachedPainter(image), contentDescription = null, modifier = modifier)
    return
  }
  Box(modifier) {
    val layer = Modifier.fillMaxSize()
    Image(cachedPainter(GuildBadgeImages.DISCOVERABLE_SHAPE), null, layer, colorFilter = ColorFilter.tint(theme.badgeInvertedBackground))
    Image(cachedPainter(GuildBadgeImages.DISCOVERABLE_GLOBE), null, layer, colorFilter = ColorFilter.tint(theme.badgeInvertedText))
  }
}

/** "1,234 Online" and "5,678 Members": an 8dp dot, 4dp gap and 14sp medium text, each text at most 40% wide. */
@Composable
private fun CountsRow(profile: InviteProfile, textMaxWidth: Dp) {
  val theme = LocalChatTheme.current
  Row(Modifier.fillMaxWidth().padding(horizontal = SIDE), verticalAlignment = Alignment.CenterVertically) {
    profile.online?.let { Count(it, theme.inviteOnline, textMaxWidth, Modifier.padding(end = 8.dp)) }
    profile.members?.let { Count(it, theme.inviteMemberDot, textMaxWidth) }
  }
}

@Composable
private fun Count(text: String, dot: Color, maxWidth: Dp, modifier: Modifier = Modifier) {
  val theme = LocalChatTheme.current
  Row(modifier, verticalAlignment = Alignment.CenterVertically) {
    Box(Modifier.padding(end = 4.dp).size(DOT_SIZE).background(dot, CircleShape))
    InviteText(text, theme.textSubtle, Modifier.widthIn(max = maxWidth))
  }
}

/** 14sp medium text on one line. */
@Composable
private fun InviteText(text: String, color: Color, modifier: Modifier = Modifier) {
  val fonts = LocalChatFonts.current
  BasicText(
    text,
    maxLines = 1,
    overflow = TextOverflow.Ellipsis,
    style = TextStyle(color = color, fontFamily = fonts.sans, fontWeight = FontWeight.Medium, fontSize = 14.sp),
    modifier = modifier,
  )
}

/** The description: three lines, 8dp under the date, faded at its end when it is cut or the profile has more. */
@Composable
private fun Body(text: String, overflow: Boolean) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  var cut by remember(text) { mutableStateOf(false) }
  Box(Modifier.fillMaxWidth().padding(top = 8.dp)) {
    BasicText(
      text,
      maxLines = BODY_MAX_LINES,
      overflow = TextOverflow.Ellipsis,
      onTextLayout = { cut = it.hasVisualOverflow },
      style = TextStyle(color = theme.textSubtle, fontFamily = fonts.sans, fontWeight = FontWeight.Medium, fontSize = 14.sp),
      modifier = Modifier.padding(horizontal = SIDE),
    )
    if (overflow || cut) {
      Box(
        Modifier
          .align(Alignment.BottomCenter)
          .padding(horizontal = CARD_BORDER)
          .fillMaxWidth()
          .height(BODY_FADE_HEIGHT)
          .background(Brush.verticalGradient(listOf(Color.Transparent, theme.inviteBackground.copy(alpha = BODY_FADE_ALPHA)))),
      )
    }
  }
}

/** "Roles Granted" (14sp semibold) over the role pills, which wrap. */
@Composable
private fun Roles(profile: InviteProfile) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  profile.rolesHeading?.let {
    BasicText(
      it,
      style = TextStyle(color = theme.textDefault, fontFamily = fonts.sans, fontWeight = FontWeight.SemiBold, fontSize = 14.sp),
      modifier = Modifier.padding(start = SIDE, end = SIDE, top = 12.dp),
    )
  }
  // Every pill has an 8dp margin on its end and bottom.
  FlowRow(
    horizontalArrangement = Arrangement.spacedBy(ROLE_MARGIN),
    verticalArrangement = Arrangement.spacedBy(ROLE_MARGIN),
    modifier = Modifier.padding(start = SIDE, end = SIDE, top = 8.dp, bottom = ROLE_MARGIN),
  ) {
    profile.roles.forEach { RolePill(it) }
  }
}

@Composable
private fun RolePill(role: InviteRole) {
  val theme = LocalChatTheme.current
  val fonts = LocalChatFonts.current
  Row(
    Modifier.clip(ROLE_SHAPE).background(theme.inviteRoleBackground).padding(ROLE_PADDING),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    // RoleDotView: the default role colour is black on a light theme, white on a dark one.
    val dot = role.color ?: if (theme.dark) Color.White else Color.Black
    Box(Modifier.padding(end = ROLE_GAP).size(ROLE_DOT_SIZE).background(dot, CircleShape))
    role.iconUrl?.let {
      AsyncImage(it, contentDescription = null, modifier = Modifier.padding(end = ROLE_GAP).size(ROLE_ICON_SIZE))
    }
    role.emoji?.let {
      BasicText(it, style = TextStyle(fontSize = 14.sp), modifier = Modifier.padding(end = ROLE_GAP))
    }
    BasicText(
      role.name,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      style = TextStyle(color = theme.headingPrimary, fontFamily = fonts.sans, fontWeight = FontWeight.Normal, fontSize = 12.sp),
    )
  }
}

/** DCDButton: the connected green, white 14sp semibold text, 8dp padding all round, 16dp from the card's edges. */
@Composable
private fun AcceptButton(profile: InviteProfile) {
  val theme = LocalChatTheme.current
  // The preview button under it takes the bottom margin.
  val margin = if (profile.preview != null) Modifier.padding(start = SIDE, end = SIDE, top = SIDE) else Modifier.padding(SIDE)
  CardButton(profile.button, profile.url, theme.controlConnected, theme.inviteButtonText, margin)
}

/** Ours: the secondary button that previews the server, 8dp under the accept button. */
@Composable
private fun PreviewButton(text: String, url: String) {
  val theme = LocalChatTheme.current
  CardButton(
    text,
    url,
    theme.controlSecondary,
    theme.controlSecondaryText,
    Modifier.padding(start = SIDE, end = SIDE, top = PREVIEW_GAP, bottom = SIDE),
  )
}

/** A rounded full-width button that reports [url] when tapped. */
@Composable
private fun CardButton(text: String, url: String, background: Color, textColor: Color, margin: Modifier) {
  val fonts = LocalChatFonts.current
  val actions = LocalChatActions.current
  Box(
    contentAlignment = Alignment.Center,
    modifier = margin
      .fillMaxWidth()
      .clip(BUTTON_SHAPE)
      .background(background)
      .chatPress(onClick = { actions.onLinkPress(url) })
      .padding(BUTTON_PADDING),
  ) {
    BasicText(
      text,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      style = TextStyle(
        color = textColor,
        fontFamily = fonts.sans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        textAlign = TextAlign.Center,
      ),
    )
  }
}
