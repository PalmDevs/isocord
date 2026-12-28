package me.palmdevs.isocord.notifications.push

import kotlinx.serialization.Serializable
import me.palmdevs.isocord.core.Links
import me.palmdevs.isocord.core.decodeOrNull
import me.palmdevs.isocord.network.ChannelType
import me.palmdevs.isocord.network.RelationshipType
import me.palmdevs.isocord.notifications.gateway.RawChannel
import me.palmdevs.isocord.notifications.gateway.RawEmbed
import me.palmdevs.isocord.notifications.gateway.RawMessage
import me.palmdevs.isocord.notifications.gateway.RawSticker
import me.palmdevs.isocord.notifications.gateway.RawUser
import me.palmdevs.isocord.notifications.notify.AccountConfig
import me.palmdevs.isocord.notifications.notify.Alert
import me.palmdevs.isocord.notifications.notify.AlertKind
import me.palmdevs.isocord.notifications.notify.AlertTag
import me.palmdevs.isocord.notifications.notify.DispatchContext
import me.palmdevs.isocord.notifications.notify.GuildInfo
import me.palmdevs.isocord.notifications.notify.ImagePreview
import me.palmdevs.isocord.notifications.notify.Incoming
import me.palmdevs.isocord.notifications.notify.NotificationState
import me.palmdevs.isocord.notifications.notify.UserInfo
import me.palmdevs.isocord.notifications.notify.avatarUrl
import me.palmdevs.isocord.notifications.notify.describe
import me.palmdevs.isocord.notifications.notify.forumAlert
import me.palmdevs.isocord.notifications.notify.friendAlert
import me.palmdevs.isocord.notifications.notify.guildIconUrl
import me.palmdevs.isocord.notifications.notify.previewText
import me.palmdevs.isocord.notifications.notify.ringStrings
import me.palmdevs.isocord.voice.telecom.IncomingRing

/** Push Notification Type (docs.discord.food), as far as Isocord handles them by name. */
object PushType {
  const val MESSAGE_CREATE = "MESSAGE_CREATE"
  const val FORUM_THREAD_CREATED = "FORUM_THREAD_CREATED"
  const val RELATIONSHIP_ADD = "RELATIONSHIP_ADD"
  const val GUILD_SCHEDULED_EVENT_UPDATE = "GUILD_SCHEDULED_EVENT_UPDATE"
  const val CALL_RING = "CALL_RING"
  const val CALL_RING_END = "CALL_RING_END"
  const val CALL_ACK = "CALL_ACK"
  const val CHANNEL_ACK = "CHANNEL_ACK"
}

/** Notification Type, `notif_type_id`: the ones with a channel of their own that arrive as generic pushes. */
private object NotificationType {
  const val REACTION = "23"
  const val SUSPICIOUS_SESSION = "27"
  const val NEW_USER_SESSION = "28"
  const val CUSTOM_STATUS_UPDATE = "37"
}

/** Attachment Text Variant. */
private object AttachmentText {
  val IMAGES = setOf("1", "2", "3")
  val VIDEOS = setOf("4", "5")
}

private val SNOWFLAKE = Regex("\\d+")

/** `__category` of a message that can be replied to. */
private const val CAN_REPLY = "can_reply"

/** The `message` field: the parts of the message that have no field of their own. */
@Serializable
private class PartialMessage(
  val author: RawUser? = null,
  val mentions: List<RawUser> = emptyList(),
  val embeds: List<RawEmbed> = emptyList(),
  val sticker_items: List<RawSticker> = emptyList(),
)

/** A push as FCM delivers it: every value is a string. [receivedAt] is when Google took it in (ms). */
class Push(private val data: Map<String, String>, private val receivedAt: Long) {
  operator fun get(field: String): String? = data[field]?.takeIf { it.isNotEmpty() && it != "null" }

  val type get() = get("type")
  val receiverId get() = get("receiving_user_id")
  val sentAt get() = get("sent_at_ms")?.toLongOrNull() ?: receivedAt

  /**
   * The channels a CHANNEL_ACK, CALL_ACK or CALL_RING_END is about. ChannelListSerializer: `1,2`, or a JSON array for
   * calls.
   */
  val channelIds
    get() = get("channel_ids")?.let { ids -> SNOWFLAKE.findAll(ids).map { it.value }.toList() }.orEmpty()

  private val userName get() = get("user_global_name") ?: get("user_username") ?: ""
  private val userAvatarUrl get() = get("user_id")?.let { avatarUrl(it, get("user_avatar"), get("user_discriminator")) }

  /** What the push tells of its place, as the gateway sessions know it from READY. */
  private fun state(account: AccountConfig, channel: RawChannel): NotificationState {
    val guildId = get("guild_id")
    return NotificationState(account.userId).apply {
      learn(
        DispatchContext(
          channel = channel,
          parent = get("parent_id")?.let { RawChannel(id = it, name = get("parent_name"), guild_id = guildId) },
          guildId = guildId,
          guild =
            guildId?.let {
              GuildInfo(get("guild_name") ?: "", defaultNotifications = null, myRoles = emptySet(), roleNames = emptyMap(), icon = get("guild_icon"))
            },
        )
      )
    }
  }

  private fun channel(): RawChannel? =
    get("channel_id")?.let {
      RawChannel(
        id = it,
        type = get("channel_type")?.toIntOrNull() ?: ChannelType.GUILD_TEXT,
        name = get("channel_name"),
        guild_id = get("guild_id"),
        parent_id = get("parent_id"),
        icon = get("channel_icon"),
      )
    }

  /** MESSAGE_CREATE, null when it names no message or the account wrote it. */
  fun incoming(account: AccountConfig): Incoming? {
    if (get("is_from_current_user") == "true") return null
    val channel = channel() ?: return null
    val partial = get("message")?.let { decodeOrNull(PartialMessage.serializer(), it) } ?: PartialMessage()
    val message =
      RawMessage(
        id = get("message_id") ?: return null,
        channel_id = channel.id,
        guild_id = channel.guild_id,
        author =
          RawUser(
            id = get("user_id") ?: return null,
            username = get("user_username"),
            global_name = get("user_global_name"),
            avatar = get("user_avatar"),
            discriminator = get("user_discriminator"),
            system = partial.author?.system == true,
          ),
        content = get("message_content") ?: "",
        mentions = partial.mentions,
        embeds = partial.embeds,
        sticker_items = partial.sticker_items,
      )
    val state = state(account, channel)
    val hidden = get("is_spoiler_channel") == "true"
    val image = get("image_url_ergo_android") ?: get("image_url")
    return describe(
      message,
      state.channels.getValue(channel.id),
      state,
      account,
      text = if (hidden) account.string("spoiler") else messageText(message, state, account),
      image = image?.takeIf { !hidden }?.let { ImagePreview(message.id, it) },
      canReply = get("__category") == CAN_REPLY,
      silent = get("silent") == "true",
    )
  }

  /** The content, else a label for what the message carries. The push counts attachments instead of listing them. */
  private fun messageText(message: RawMessage, state: NotificationState, account: AccountConfig): String {
    if (message.content.isEmpty()) {
      val variant = get("attachment_text_variant")
      if (variant in AttachmentText.IMAGES || (get("image_count")?.toIntOrNull() ?: 0) > 0) return account.string("previewImage")
      if (variant in AttachmentText.VIDEOS || (get("video_count")?.toIntOrNull() ?: 0) > 0) return account.string("previewVideo")
      get("poll_question")?.let { return it }
    }
    return previewText(message, state, message.guild_id?.let { state.guilds[it] }, account)
  }

  /** CALL_RING. */
  fun ring(account: AccountConfig): IncomingRing? {
    val channel = channel() ?: return null
    return IncomingRing(
      accountId = account.userId,
      channelId = channel.id,
      name = userName,
      group = if (channel.type == ChannelType.GROUP_DM) channel.name ?: account.string("unnamedGroup") else null,
      avatarUrl = userAvatarUrl,
      strings = ringStrings(account),
    )
  }

  /** Everything else that shows something, null for a push without a text to show. */
  fun alert(account: AccountConfig): Alert? =
    when (type) {
      PushType.RELATIONSHIP_ADD -> relationshipAlert(account)
      PushType.FORUM_THREAD_CREATED -> threadAlert(account)
      else -> titledAlert(account)
    }

  private fun relationshipAlert(account: AccountConfig): Alert? {
    val user = UserInfo(get("user_id") ?: return null, userName, get("user_avatar"), get("user_discriminator"))
    return friendAlert(user, accepted = get("rel_type") == RelationshipType.FRIEND.toString(), account)
  }

  private fun threadAlert(account: AccountConfig): Alert? {
    val thread = channel() ?: return null
    val state = state(account, thread)
    return forumAlert(thread, state.channels[thread.parent_id] ?: return null, state, account)
  }

  /** A push that brings its own words: getTitle and getContent (NotificationDataUtils) show `title` and `subtitle`. */
  private fun titledAlert(account: AccountConfig): Alert? {
    val title = get("title") ?: return null
    val link =
      get("channel_id")?.let { Links.channel(get("guild_id"), it, get("message_id"), account.userId) }
        ?: Links.open(account.userId, get("deeplink"))
    val userId = get("user_id")
    val messageId = get("message_id")
    val event = type == PushType.GUILD_SCHEDULED_EVENT_UPDATE
    val (kind, tag) =
      when (get("notif_type_id")) {
        NotificationType.REACTION -> AlertKind.REACTION to messageId?.let(AlertTag::reaction)
        NotificationType.CUSTOM_STATUS_UPDATE -> AlertKind.STATUS to userId?.let(AlertTag::status)
        NotificationType.SUSPICIOUS_SESSION, NotificationType.NEW_USER_SESSION -> AlertKind.SYSTEM to null
        else -> if (event) AlertKind.EVENT to get("guild_scheduled_event_id")?.let(AlertTag::event) else AlertKind.OTHER to null
      }
    return Alert(
      accountId = account.userId,
      kind = kind,
      // getTag: the type and the deep link.
      tag = tag ?: "$type:${get("deeplink") ?: link}",
      title = title,
      text = get("subtitle") ?: if (event) account.string("happeningNow") else "",
      iconUrl = get("icon_url") ?: userAvatarUrl ?: get("guild_id")?.let { guildIconUrl(it, get("guild_icon")) },
      link = link,
    )
  }
}
