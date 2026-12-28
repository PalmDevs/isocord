package me.palmdevs.isocord.chat.rows

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import me.palmdevs.isocord.R
import me.palmdevs.isocord.chat.chatPress
import me.palmdevs.isocord.chat.list.LocalChatActions
import me.palmdevs.isocord.chat.list.LocalChatFonts
import me.palmdevs.isocord.chat.list.LocalChatTheme
import me.palmdevs.isocord.chat.media.cachedPainter
import me.palmdevs.isocord.notifications.notify.avatarUrl
import me.palmdevs.isocord.notifications.notify.title

/** ChatBeginningRowIcon: a "lg" Mana icon, 24dp, in the icon-strong colour. */
private val ICON_SIZE = 24.dp

/** The drawable of a ChatBeginningRowIcon: the text (locked when private), thread or forum post (chat bubble) icon. */
internal fun welcomeIcon(name: String?): Int? = when (name) {
  "text" -> R.drawable.mention_text
  "text-locked" -> R.drawable.channel_text_lock
  "thread" -> R.drawable.mention_thread
  "post" -> R.drawable.mention_message
  else -> null
}

/** The drawable of a [WelcomeAction]'s icon: the members header icon, or the pencil. */
private fun actionIcon(name: String?): Int? = when (name) {
  "members" -> R.drawable.welcome_members
  "edit" -> R.drawable.welcome_pencil
  else -> null
}

/**
 * The start of a channel's history (ChatBeginningRow): a 64dp icon (the other user's avatar in a DM), title, subtitle.
 * DMs are centred, channels left-aligned. A DM adds the mutual servers and the relationship buttons.
 */
@Composable
fun WelcomeRow(row: ChatRow.Welcome) {
  val theme = LocalChatTheme.current
  val sans = LocalChatFonts.current.sans
  val actions = LocalChatActions.current
  val dm = row.avatarUrl != null
  Column(
    horizontalAlignment = if (dm) Alignment.CenterHorizontally else Alignment.Start,
    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp),
  ) {
    if (row.avatarUrl != null) {
      AsyncImage(
        model = row.avatarUrl,
        contentDescription = null,
        contentScale = ContentScale.Crop,
        modifier = Modifier
          .size(80.dp)
          .clip(CircleShape)
          .then(row.profileUrl?.let { url -> Modifier.chatPress(onClick = { actions.onLinkPress(url) }) } ?: Modifier)
          .background(theme.cardBackground),
      )
    } else {
      Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier.size(64.dp).clip(RoundedCornerShape(16.dp)).background(theme.placeholder),
      ) {
        val icon = welcomeIcon(row.icon)
        if (icon != null) {
          Image(
            painter = cachedPainter(icon),
            contentDescription = null,
            colorFilter = ColorFilter.tint(theme.textStrong),
            modifier = Modifier.size(ICON_SIZE),
          )
        } else {
          BasicText(
            text = row.glyph ?: "#",
            style = TextStyle(
              color = theme.textStrong,
              fontFamily = sans,
              fontWeight = FontWeight.Medium,
              fontSize = 36.sp,
              lineHeight = 40.sp,
            ),
          )
        }
      }
    }
    val align = if (dm) TextAlign.Center else TextAlign.Start
    BasicText(
      text = row.title,
      style = TextStyle(
        color = theme.textStrong,
        fontFamily = sans,
        fontWeight = FontWeight.Bold,
        fontSize = if (dm) 28.sp else 24.sp,
        lineHeight = if (dm) 34.sp else 30.sp,
        textAlign = align,
      ),
      modifier = Modifier.padding(top = 16.dp),
    )
    if (row.handle != null) {
      BasicText(
        text = row.handle,
        style = TextStyle(
          color = theme.textDefault,
          fontFamily = sans,
          fontWeight = FontWeight.Medium,
          fontSize = 20.sp,
          lineHeight = 24.sp,
          textAlign = align,
        ),
      )
    }
    if (row.subtitleSpans.isNotEmpty()) {
      // ChatBeginningRowHeader's subtitle (body-md/medium), then LinkManageButtons and ChannelAccessInfo.
      Box(Modifier.padding(top = 8.dp, bottom = 16.dp)) {
        MessageText(row.subtitleSpans, fontSize = 16.sp, lineHeight = 20.sp)
      }
      GuildWelcomeExtras(row)
    } else if (row.subtitle != null) {
      BasicText(
        text = row.subtitle,
        style = TextStyle(
          color = theme.textDefault,
          fontFamily = sans,
          fontWeight = FontWeight.Medium,
          fontSize = 16.sp,
          lineHeight = 20.sp,
          textAlign = align,
        ),
        modifier = Modifier.padding(top = 8.dp, bottom = if (dm) 0.dp else 16.dp),
      )
      if (dm) DmExtras(row)
    } else if (row.tags.isNotEmpty()) {
      FlowRow(
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
        modifier = Modifier.padding(top = 8.dp, bottom = 16.dp),
      ) {
        row.tags.forEach { WelcomeTagChip(it) }
      }
    } else {
      Spacer(Modifier.height(16.dp))
    }
  }
}

/** ForumPostAppliedTags' chip (TagGroup size xs): 24dp tall, emoji 14dp, name text-xs/medium. */
@Composable
private fun WelcomeTagChip(tag: WelcomeTag) {
  val theme = LocalChatTheme.current
  Row(
    verticalAlignment = Alignment.CenterVertically,
    horizontalArrangement = Arrangement.spacedBy(4.dp),
    modifier = Modifier
      .heightIn(min = 24.dp)
      .border(1.dp, theme.controlSecondaryBorder, RoundedCornerShape(4.dp))
      .background(theme.controlSecondary, RoundedCornerShape(4.dp))
      .padding(horizontal = 8.dp),
  ) {
    if (tag.emojiUrl != null) {
      AsyncImage(model = tag.emojiUrl, contentDescription = null, modifier = Modifier.size(14.dp))
    }
    BasicText(
      text = tag.name,
      maxLines = 1,
      overflow = TextOverflow.Ellipsis,
      style = TextStyle(
        color = theme.controlSecondaryText,
        fontFamily = LocalChatFonts.current.sans,
        fontWeight = FontWeight.Medium,
        fontSize = 12.sp,
        lineHeight = 16.sp,
      ),
    )
  }
}

/** The pile's icon size (GuildIconSizes.SMALL), its gap and the share of an icon the next one covers (GuildIconPile). */
private val PILE_ICON = 30.dp
private val PILE_GAP = 2.dp
private const val PILE_DEPTH = 0.25f

/** ChatBeginningRowDM's styles: the pile row's top margin and label inset, the buttons' top margin and gap. */
private val MUTUALS_TOP = 6.dp
private val MUTUALS_LABEL_START = 8.dp
private val MUTUALS_LABEL_HEIGHT = 26.dp
private val ACTIONS_TOP = 16.dp
internal val ACTIONS_GAP = 8.dp

/** Button size sm: 32dp tall, 12dp side padding, an 18dp icon 4dp before the label, button.BORDER_RADIUS corners. */
private val BUTTON_HEIGHT = 32.dp
private val BUTTON_PADDING = 12.dp
private val BUTTON_ICON_SIZE = 18.dp
private val BUTTON_ICON_GAP = 4.dp
private val BUTTON_SHAPE = RoundedCornerShape(8.dp)
private const val DISABLED_ALPHA = 0.5f

/** What ChatBeginningRowDM shows under the message: the mutual servers, a friend request, the buttons. */
@Composable
private fun DmExtras(row: ChatRow.Welcome) {
  if (row.mutualGuilds.isNotEmpty() && row.mutualLabel != null) MutualServers(row, row.mutualLabel)
  if (row.request != null) FriendRequest(row.request, row.requestName)
  if (row.actions.isNotEmpty()) {
    FlowRow(
      horizontalArrangement = Arrangement.spacedBy(ACTIONS_GAP, Alignment.CenterHorizontally),
      verticalArrangement = Arrangement.spacedBy(ACTIONS_GAP),
      modifier = Modifier.padding(top = if (row.request != null) ACTIONS_GAP else ACTIONS_TOP),
    ) {
      row.actions.forEach { WelcomeButton(it) }
    }
  }
  Spacer(Modifier.height(16.dp))
}

/** "{name} sent you a friend request.", the name in bold. */
@Composable
private fun FriendRequest(text: String, name: String?) {
  val theme = LocalChatTheme.current
  val start = name?.let { text.indexOf(it) } ?: -1
  val styled = buildAnnotatedString {
    if (name != null && start >= 0) {
      append(text.substring(0, start))
      withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { append(name) }
      append(text.substring(start + name.length))
    } else {
      append(text)
    }
  }
  BasicText(
    text = styled,
    style = TextStyle(
      color = theme.textDefault,
      fontFamily = LocalChatFonts.current.sans,
      fontWeight = FontWeight.Normal,
      fontSize = 14.sp,
      lineHeight = 18.sp,
      textAlign = TextAlign.Center,
    ),
    modifier = Modifier.padding(top = ACTIONS_TOP),
  )
}

/** GuildIconPile and its "N Mutual Servers" label (mutualGuildsContainer): one button that lists the servers. */
@Composable
private fun MutualServers(row: ChatRow.Welcome, label: String) {
  val theme = LocalChatTheme.current
  val actions = LocalChatActions.current
  Row(
    verticalAlignment = Alignment.CenterVertically,
    modifier = Modifier
      .padding(top = MUTUALS_TOP)
      .clip(BUTTON_SHAPE)
      .then(row.mutualUrl?.let { url -> Modifier.chatPress(onClick = { actions.onLinkPress(url) }) } ?: Modifier)
      .semantics { role = Role.Button },
  ) {
    MutualPile(row)
    BasicText(
      text = label,
      style = TextStyle(
        color = theme.textDefault,
        fontFamily = LocalChatFonts.current.sans,
        fontWeight = FontWeight.Medium,
        fontSize = 14.sp,
        lineHeight = 18.sp,
      ),
      modifier = Modifier.padding(start = MUTUALS_LABEL_START).height(MUTUALS_LABEL_HEIGHT).wrapContentHeight(Alignment.CenterVertically),
    )
  }
}

/** A server icon of the pile: its image, or the first letter of its acronym, on a rounded square. */
@Composable
private fun PileIcon(guild: WelcomeGuild) {
  val theme = LocalChatTheme.current
  Box(
    contentAlignment = Alignment.Center,
    modifier = Modifier.size(PILE_ICON).clip(RoundedCornerShape(PILE_ICON / 3)).background(theme.placeholder),
  ) {
    if (guild.iconUrl != null) {
      AsyncImage(model = guild.iconUrl, contentDescription = null, contentScale = ContentScale.Crop, modifier = Modifier.size(PILE_ICON))
    } else {
      BasicText(
        text = guild.acronym,
        maxLines = 1,
        style = TextStyle(
          color = theme.textDefault,
          fontFamily = LocalChatFonts.current.sans,
          fontWeight = FontWeight.SemiBold,
          fontSize = 12.sp,
          lineHeight = 16.sp,
        ),
      )
    }
  }
}

/** PileOverflow: the servers left out, as "+N" on a rounded square (text-sm/semibold at 30dp). */
@Composable
private fun PileOverflow(count: Int) {
  val theme = LocalChatTheme.current
  Box(
    contentAlignment = Alignment.Center,
    modifier = Modifier
      .height(PILE_ICON)
      .widthIn(min = PILE_ICON)
      .clip(RoundedCornerShape(PILE_ICON / 3))
      .background(theme.tagBackground)
      .padding(horizontal = 4.dp),
  ) {
    BasicText(
      text = "+$count",
      maxLines = 1,
      style = TextStyle(
        color = theme.textDefault,
        fontFamily = LocalChatFonts.current.sans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 18.sp,
      ),
    )
  }
}

/**
 * GuildIconPile (Pile): the icons overlap by [PILE_DEPTH] less the gap, each after the first inside a ring of the
 * chat's background, and "+N" closes the pile.
 */
@Composable
private fun MutualPile(row: ChatRow.Welcome) {
  val theme = LocalChatTheme.current
  val ringShape = RoundedCornerShape(PILE_ICON / 3 + PILE_GAP)
  Layout(
    content = {
      row.mutualGuilds.forEachIndexed { index, guild ->
        if (index == 0) {
          PileIcon(guild)
        } else {
          Box(Modifier.background(theme.background, ringShape).padding(PILE_GAP)) { PileIcon(guild) }
        }
      }
      if (row.mutualMore > 0) {
        Box(Modifier.background(theme.background, ringShape).padding(PILE_GAP)) { PileOverflow(row.mutualMore) }
      }
    },
  ) { measurables, constraints ->
    val gap = PILE_GAP.roundToPx()
    val step = (PILE_ICON * (1f - PILE_DEPTH) + PILE_GAP).roundToPx()
    val placeables = measurables.map { it.measure(constraints.copy(minWidth = 0, minHeight = 0)) }
    // A ring's wrapper is `gap` larger than its item on every side, which the pile's size leaves out.
    val width = step * (placeables.size - 1) + placeables.last().width - if (placeables.size > 1) 2 * gap else 0
    layout(width, PILE_ICON.roundToPx()) {
      placeables.forEachIndexed { index, placeable ->
        val ring = if (index == 0) 0 else gap
        placeable.place(step * index - ring, -ring)
      }
    }
  }
}

/** Button size sm, primary (the brand fill), critical (red) or secondary. A disabled one is dimmed and takes no press. */
@Composable
internal fun WelcomeButton(action: WelcomeAction) {
  val theme = LocalChatTheme.current
  val actions = LocalChatActions.current
  val fill = when {
    action.destructive -> theme.controlCritical
    action.primary -> theme.controlPrimary
    else -> theme.controlSecondary
  }
  val border = when {
    action.destructive -> theme.controlCriticalBorder
    action.primary -> theme.controlPrimaryBorder
    else -> theme.controlSecondaryBorder
  }
  val textColor = when {
    action.destructive -> theme.controlCriticalText
    action.primary -> theme.controlPrimaryText
    else -> theme.controlSecondaryText
  }
  Row(
    horizontalArrangement = Arrangement.spacedBy(BUTTON_ICON_GAP, Alignment.CenterHorizontally),
    verticalAlignment = Alignment.CenterVertically,
    modifier = Modifier
      .height(BUTTON_HEIGHT)
      .alpha(if (action.disabled) DISABLED_ALPHA else 1f)
      .clip(BUTTON_SHAPE)
      .then(if (action.disabled) Modifier else Modifier.chatPress(onClick = { actions.onLinkPress(action.url) }))
      .background(fill, BUTTON_SHAPE)
      .border(1.dp, border, BUTTON_SHAPE)
      .semantics {
        contentDescription = action.text
        role = Role.Button
        if (action.disabled) disabled()
      }
      .padding(horizontal = BUTTON_PADDING),
  ) {
    actionIcon(action.icon)?.let {
      Image(
        painter = cachedPainter(it),
        contentDescription = null,
        colorFilter = ColorFilter.tint(textColor),
        modifier = Modifier.size(BUTTON_ICON_SIZE),
      )
    }
    BasicText(
      text = action.text,
      maxLines = 1,
      style = TextStyle(
        color = textColor,
        fontFamily = LocalChatFonts.current.sans,
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 18.sp,
      ),
    )
  }
}
