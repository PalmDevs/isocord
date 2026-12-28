package me.palmdevs.isocord.core

import android.net.Uri

/** In-app links: what native views report through onLinkPress and notifications open (`handleChatLink` in links.ts). */
object Links {
  const val SCHEME = "isocord://"

  /** The query of a media link, `origin=x,y,width,height`: the tile the viewer grows out of. */
  const val ORIGIN_PARAM = "origin"

  /** The query of a notification link, `account=<userId>`: the receiving account to switch to. */
  const val ACCOUNT_PARAM = "account"

  /** The last path part of an embed media link that names the embed's corner thumbnail. */
  const val THUMBNAIL_PART = "thumbnail"

  /** The last path part of a reaction link (`react`, `reactions`) that names the super reaction chip. */
  const val BURST_PART = "burst"

  /** The guild part of a channel link outside a server. */
  const val DM_GUILD = "@me"

  /** `channel/<guild>/<channel>[/<message>][?account=<userId>]`: a channel, or a message in it. */
  fun channel(guildId: String?, channelId: String, messageId: String? = null, accountId: String? = null) =
    "$SCHEME${LinkKind.CHANNEL}/${guildId ?: DM_GUILD}/$channelId" +
      (messageId?.let { "/$it" } ?: "") +
      (accountId?.let { "?$ACCOUNT_PARAM=$it" } ?: "")

  /** `call/<channel>[?account=<userId>]`: the user answered this ringing DM or group call. The app joins it. */
  fun call(channelId: String, accountId: String? = null) =
    "$SCHEME${LinkKind.CALL}/$channelId" + (accountId?.let { "?$ACCOUNT_PARAM=$it" } ?: "")

  /** `friend-requests?account=<userId>`: the account's pending friend requests. */
  fun friendRequests(accountId: String) = "$SCHEME${LinkKind.FRIEND_REQUESTS}?$ACCOUNT_PARAM=$accountId"

  /** `open[/<url>]?account=<userId>`: the account, and the Discord link in it when there is one. */
  fun open(accountId: String, url: String? = null) =
    "$SCHEME${LinkKind.OPEN}" + (url?.let { "/${Uri.encode(it)}" } ?: "") + "?$ACCOUNT_PARAM=$accountId"
}

/** The first part of the path of an in-app link built natively. */
object LinkKind {
  const val ADD_REACTION = "add-reaction"
  const val AUTHOR = "author"
  const val CALL = "call"
  const val CHANNEL = "channel"
  /** `component-media/<message>/<component id>/<item>`: a gallery item or section thumbnail. */
  const val COMPONENT_MEDIA = "component-media"
  const val EMBED_MEDIA = "embed-media"
  /** `embed-text/<message>/<embed>/<part>[/<field>]`: a held part of an embed's text ([EmbedTextPart]). */
  const val EMBED_TEXT = "embed-text"
  /** `file/<message>/<attachment>`: a file or audio attachment card. */
  const val FILE = "file"
  const val FORWARD_COMPONENT_MEDIA = "forward-component-media"
  const val FORWARD_EMBED_MEDIA = "forward-embed-media"
  const val FORWARD_EMBED_TEXT = "forward-embed-text"
  const val FORWARD_FILE = "forward-file"
  const val FORWARD_MEDIA = "forward-media"
  /** `inline-code/<text>`: a tapped inline code span, its text URL-encoded. */
  const val INLINE_CODE = "inline-code"
  const val FRIEND_REQUESTS = "friend-requests"
  const val OPEN = "open"
  const val MEDIA = "media"
  /** `sticker/<image url>`: a tapped sticker, its URL encoded. */
  const val STICKER = "sticker"
  const val REACT = "react"
  const val REACTIONS = "reactions"
  const val RESULT = "result"
  const val RETRY = "retry"
  /** Takes a file off a message while its files upload. */
  const val CANCEL_UPLOAD = "cancel-upload"
  const val VIEWER = "viewer"
}

/** The part of an embed an `embed-text` link names (EmbedView's setProvider, setAuthor, setTitle and so on). */
object EmbedTextPart {
  const val PROVIDER = "provider"
  const val AUTHOR = "author"
  const val TITLE = "title"
  const val DESCRIPTION = "description"
  const val FIELD_NAME = "field-name"
  const val FIELD_VALUE = "field-value"
  const val FOOTER = "footer"
}
