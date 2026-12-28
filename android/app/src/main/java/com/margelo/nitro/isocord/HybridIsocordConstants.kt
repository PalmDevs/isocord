package com.margelo.nitro.isocord

import android.os.LocaleList
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import me.palmdevs.isocord.MainActivity
import me.palmdevs.isocord.chat.list.LONGEST_SCROLL_MS
import me.palmdevs.isocord.chat.list.SwipeAction
import me.palmdevs.isocord.chat.list.SwipeMode
import me.palmdevs.isocord.chat.list.TypingInsetSpring
import me.palmdevs.isocord.chat.rows.AVATAR_SIZE
import me.palmdevs.isocord.chat.rows.GuildBadgeImages
import me.palmdevs.isocord.chat.rows.REACTION_CHIP_HEIGHT
import me.palmdevs.isocord.chat.viewer.ViewerAction
import me.palmdevs.isocord.chat.viewer.ViewerMotion
import me.palmdevs.isocord.core.EmbedTextPart
import me.palmdevs.isocord.core.LinkKind
import me.palmdevs.isocord.core.Links
import me.palmdevs.isocord.expressions.GridItemFlag
import me.palmdevs.isocord.expressions.GridKindName
import me.palmdevs.isocord.expressions.gifs.GifTileIcon
import me.palmdevs.isocord.gateway.GatewayEventKind
import me.palmdevs.isocord.gateway.GatewayStateWire
import me.palmdevs.isocord.input.INPUT_LINE_HEIGHT_DP
import me.palmdevs.isocord.input.NodeType
import me.palmdevs.isocord.network.ClientBuild
import me.palmdevs.isocord.network.Discord
import me.palmdevs.isocord.network.GatewayConfig
import me.palmdevs.isocord.network.ScopedCookieJar
import me.palmdevs.isocord.notifications.notify.NotificationKind

/** Hands JS the values native code owns (src/native/specs/IsocordConstants.nitro.ts). */
@DoNotStrip
@Keep
class HybridIsocordConstants : HybridIsocordConstantsSpec() {
  override fun getConstants(): ConstantsMap = ConstantsMap(
    splashContentNativeId = MainActivity.SPLASH_CONTENT_NATIVE_ID,
    linkScheme = Links.SCHEME,
    originParam = Links.ORIGIN_PARAM,
    accountParam = Links.ACCOUNT_PARAM,
    thumbnailPart = Links.THUMBNAIL_PART,
    burstPart = Links.BURST_PART,
    linkKind = LinkKindConstants(
      addReaction = LinkKind.ADD_REACTION,
      author = LinkKind.AUTHOR,
      call = LinkKind.CALL,
      channel = LinkKind.CHANNEL,
      componentMedia = LinkKind.COMPONENT_MEDIA,
      embedMedia = LinkKind.EMBED_MEDIA,
      embedText = LinkKind.EMBED_TEXT,
      file = LinkKind.FILE,
      forwardComponentMedia = LinkKind.FORWARD_COMPONENT_MEDIA,
      forwardEmbedMedia = LinkKind.FORWARD_EMBED_MEDIA,
      forwardEmbedText = LinkKind.FORWARD_EMBED_TEXT,
      forwardFile = LinkKind.FORWARD_FILE,
      forwardMedia = LinkKind.FORWARD_MEDIA,
      inlineCode = LinkKind.INLINE_CODE,
      friendRequests = LinkKind.FRIEND_REQUESTS,
      open = LinkKind.OPEN,
      media = LinkKind.MEDIA,
      sticker = LinkKind.STICKER,
      react = LinkKind.REACT,
      reactions = LinkKind.REACTIONS,
      result = LinkKind.RESULT,
      retry = LinkKind.RETRY,
      cancelUpload = LinkKind.CANCEL_UPLOAD,
      viewer = LinkKind.VIEWER,
    ),
    embedTextPart = EmbedTextPartConstants(
      provider = EmbedTextPart.PROVIDER,
      author = EmbedTextPart.AUTHOR,
      title = EmbedTextPart.TITLE,
      description = EmbedTextPart.DESCRIPTION,
      fieldName = EmbedTextPart.FIELD_NAME,
      fieldValue = EmbedTextPart.FIELD_VALUE,
      footer = EmbedTextPart.FOOTER,
    ),
    viewerAction = ViewerActionConstants(
      options = ViewerAction.OPTIONS,
      alt = ViewerAction.ALT,
      speed = ViewerAction.SPEED,
    ),
    nodeType = NodeTypeConstants(
      EMOJI_HIGHLIGHT = NodeType.EMOJI_HIGHLIGHT.toDouble(),
      USER_HIGHLIGHT = NodeType.USER_HIGHLIGHT.toDouble(),
      ROLE_HIGHLIGHT = NodeType.ROLE_HIGHLIGHT.toDouble(),
      CHANNEL_HIGHLIGHT = NodeType.CHANNEL_HIGHLIGHT.toDouble(),
      SILENT_HIGHLIGHT = NodeType.SILENT_HIGHLIGHT.toDouble(),
      MARKDOWN = NodeType.MARKDOWN.toDouble(),
    ),
    swipeMode = SwipeModeConstants(
      reply = SwipeMode.REPLY,
      replyEdit = SwipeMode.REPLY_EDIT,
    ),
    swipeAction = SwipeActionConstants(
      reply = SwipeAction.Reply.wire,
      edit = SwipeAction.Edit.wire,
    ),
    dmGuild = Links.DM_GUILD,
    notificationKind = NotificationKindConstants(
      calls = NotificationKind.CALLS,
      directMessages = NotificationKind.DIRECT_MESSAGES,
      friendRequests = NotificationKind.FRIEND_REQUESTS,
      reactions = NotificationKind.REACTIONS,
      messages = NotificationKind.MESSAGES,
      forumPosts = NotificationKind.FORUM_POSTS,
      events = NotificationKind.EVENTS,
      systemMessages = NotificationKind.SYSTEM_MESSAGES,
    ),
    avatarSize = AVATAR_SIZE.value.toDouble(),
    reactionChipHeight = REACTION_CHIP_HEIGHT.value.toDouble(),
    clientVersionCode = ClientBuild.VERSION_CODE.toDouble(),
    clientVersionName = ClientBuild.VERSION_NAME,
    discord = DiscordConstants(
      apiVersion = Discord.API_VERSION.toDouble(),
      apiBase = Discord.API_BASE,
      gatewayUrl = Discord.GATEWAY_URL,
      websocketOrigin = Discord.WEBSOCKET_ORIGIN,
      cdnBase = Discord.CDN_BASE,
      webUrl = Discord.WEB_URL,
    ),
    cookieScopeHeader = ScopedCookieJar.SCOPE_HEADER,
    accountCookieScopePrefix = ScopedCookieJar.ACCOUNT_PREFIX,
    uploader = UploaderConstants(
      idSeparator = UploaderWire.ID_SEPARATOR,
      errorCancelled = UploaderWire.ERROR_CANCELLED,
      errorFailed = UploaderWire.ERROR_FAILED,
      errorHttpPrefix = UploaderWire.ERROR_HTTP_PREFIX,
      phaseCompress = UploaderWire.PHASE_COMPRESS,
      phaseUpload = UploaderWire.PHASE_UPLOAD,
    ),
    viewerMotion = ViewerMotionConstants(
      entranceMs = ViewerMotion.ENTRANCE_MS.toDouble(),
      overlayInMs = ViewerMotion.OVERLAY_IN_MS.toDouble(),
      overlayOutMs = ViewerMotion.OVERLAY_OUT_MS.toDouble(),
    ),
    typingInsetSpring = TypingInsetSpringConstants(
      mass = TypingInsetSpring.MASS.toDouble(),
      damping = TypingInsetSpring.DAMPING.toDouble(),
      stiffness = TypingInsetSpring.STIFFNESS.toDouble(),
    ),
    expressionGrid = ExpressionGridConstants(
      kindEmoji = GridKindName.EMOJI,
      kindSticker = GridKindName.STICKER,
      itemAnimated = GridItemFlag.ANIMATED.toDouble(),
      itemLocked = GridItemFlag.LOCKED.toDouble(),
    ),
    gifGrid = GifGridConstants(
      iconTrending = GifTileIcon.TRENDING,
      iconFavorites = GifTileIcon.FAVORITES,
    ),
    chatInputLineHeight = INPUT_LINE_HEIGHT_DP.toDouble(),
    longestScrollMs = LONGEST_SCROLL_MS.toDouble(),
    gateway = GatewayConstants(
      minBackoffMs = GatewayConfig.MIN_BACKOFF_MS.toDouble(),
      maxBackoffMs = GatewayConfig.MAX_BACKOFF_MS.toDouble(),
      qosVersion = GatewayConfig.QOS_VERSION.toDouble(),
      eventState = GatewayEventKind.STATE,
      eventDispatch = GatewayEventKind.DISPATCH,
      eventAuthFailed = GatewayEventKind.AUTH_FAILED,
      eventNeedIdentify = GatewayEventKind.NEED_IDENTIFY,
      eventSessionCleared = GatewayEventKind.SESSION_CLEARED,
      eventReadyBytes = GatewayEventKind.READY_BYTES,
      eventHello = GatewayEventKind.HELLO,
      eventReconnecting = GatewayEventKind.RECONNECTING,
      eventClosed = GatewayEventKind.CLOSED,
      stateDisconnected = GatewayStateWire.DISCONNECTED,
      stateConnecting = GatewayStateWire.CONNECTING,
      stateIdentifying = GatewayStateWire.IDENTIFYING,
      stateResuming = GatewayStateWire.RESUMING,
      stateConnected = GatewayStateWire.CONNECTED,
    ),
    systemLanguage = LocaleList.getAdjustedDefault()[0].toLanguageTag(),
    guildBadgeImage = guildBadgeImages(),
  )

  /** Each badge image's drawable name, which React Native's Image loads. */
  private fun guildBadgeImages(): GuildBadgeImageConstants {
    val resources = (NitroModules.applicationContext ?: error("NitroModules.applicationContext is null")).resources
    fun name(id: Int) = resources.getResourceEntryName(id)
    return GuildBadgeImageConstants(
      verified = name(GuildBadgeImages.VERIFIED),
      partnered = name(GuildBadgeImages.PARTNERED),
      communityDark = name(GuildBadgeImages.COMMUNITY_DARK),
      communityLight = name(GuildBadgeImages.COMMUNITY_LIGHT),
      communityPremium = name(GuildBadgeImages.COMMUNITY_PREMIUM),
    )
  }
}
