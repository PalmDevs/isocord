package me.palmdevs.isocord.notifications.push

import me.palmdevs.isocord.notifications.notify.AccountConfig
import me.palmdevs.isocord.notifications.notify.AlertKind
import me.palmdevs.isocord.notifications.notify.AlertTag
import me.palmdevs.isocord.notifications.notify.snowflakeAt
import me.palmdevs.isocord.notifications.notify.snowflakeTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

private const val ME = "10"

class PushContentTest {
  private val account =
    AccountConfig(
      userId = ME,
      token = "",
      capabilities = 0,
      properties = "",
      strings =
        listOf("spoiler", "previewImage", "previewVideo", "previewSticker", "previewEmbed", "unnamedGroup", "friendRequest", "friendAccepted")
          .associateWith { it },
    )

  private fun push(vararg fields: Pair<String, String>) = Push(mapOf(*fields), receivedAt = 5)

  /** The documented example, in a server unless [fields] say otherwise. */
  private fun message(vararg fields: Pair<String, String>) =
    push(
      "type" to "MESSAGE_CREATE",
      "channel_id" to "1",
      "channel_type" to "0",
      "channel_name" to "general",
      "guild_id" to "2",
      "guild_name" to "My Cool Server",
      "message_id" to "3",
      "message_content" to "hey, are you around?",
      "user_id" to "4",
      "user_username" to "dolfies",
      "user_global_name" to "Dolfies",
      *fields,
    )

  @Test
  fun describesAServerMessage() {
    val incoming = message("__category" to "can_reply").incoming(account)!!
    assertEquals(ME, incoming.accountId)
    assertEquals("#general, My Cool Server", incoming.title)
    assertEquals("Dolfies", incoming.authorName)
    assertEquals("hey, are you around?", incoming.text)
    assertTrue(incoming.canReply)
    assertTrue(incoming.isGroup)
    assertFalse(incoming.silent)
  }

  @Test
  fun describesADirectMessage() {
    val incoming = push(
      "type" to "MESSAGE_CREATE", "channel_id" to "1", "channel_type" to "1", "channel_name" to "dolfies",
      "message_id" to "3", "message_content" to "hi", "user_id" to "4", "user_username" to "dolfies", "silent" to "true",
    ).incoming(account)!!
    assertNull(incoming.title)
    assertTrue(incoming.isPrivate)
    assertFalse(incoming.canReply)
    assertTrue(incoming.silent)
  }

  @Test
  fun flattensMentionsFromThePartialMessage() {
    val incoming = message("message_content" to "<@5> hi", "message" to """{"mentions":[{"id":"5","username":"ana"}]}""").incoming(account)!!
    assertEquals("@ana hi", incoming.text)
  }

  @Test
  fun labelsAMessageWithoutContent() {
    fun text(vararg fields: Pair<String, String>) = message("message_content" to "", *fields).incoming(account)!!.text
    assertEquals("previewImage", text("attachment_text_variant" to "2"))
    assertEquals("previewVideo", text("video_count" to "1"))
    assertEquals("Lunch?", text("poll_question" to "Lunch?"))
    assertEquals("Wave", text("message" to """{"sticker_items":[{"name":"Wave"}]}"""))
  }

  @Test
  fun hidesASpoilerChannel() {
    val incoming = message("is_spoiler_channel" to "true", "image_url" to "https://example.com/a.png").incoming(account)!!
    assertEquals("spoiler", incoming.text)
    assertNull(incoming.image)
  }

  @Test
  fun skipsTheAccountsOwnMessages() = assertNull(message("is_from_current_user" to "true").incoming(account))

  @Test
  fun tellsARequestFromAnAcceptedOne() {
    fun alert(type: String) =
      push("type" to "RELATIONSHIP_ADD", "rel_type" to type, "user_id" to "4", "user_username" to "dolfies").alert(account)!!
    assertEquals(AlertKind.FRIEND_REQUEST, alert("3").kind)
    assertEquals("isocord://friend-requests?account=$ME", alert("3").link)
    assertEquals(AlertKind.FRIEND_ACCEPTED, alert("1").kind)
  }

  @Test
  fun givesAReactionItsKindAndMessage() {
    val alert = push(
      "type" to "GENERIC_PUSH_NOTIFICATION_SENT", "notif_type_id" to "23", "title" to "Ana", "subtitle" to "Reacted to you",
      "channel_id" to "1", "message_id" to "3",
    ).alert(account)!!
    assertEquals(AlertKind.REACTION, alert.kind)
    assertEquals(AlertTag.reaction("3"), alert.tag)
    assertEquals("Reacted to you", alert.text)
    assertEquals("isocord://channel/@me/1/3?account=$ME", alert.link)
  }

  @Test
  fun skipsAnUnknownPushWithoutATitle() = assertNull(push("type" to "SOMETHING_NEW").alert(account))

  @Test
  fun readsAcknowledgements() {
    val ack = push("type" to "CHANNEL_ACK", "channel_ids" to "1,2")
    assertEquals(listOf("1", "2"), ack.channelIds)
    assertEquals(listOf("1", "2"), push("type" to "CALL_ACK", "channel_ids" to """["1","2"]""").channelIds)
    assertEquals(5L, ack.sentAt)
    assertEquals(1786502869340, snowflakeTime(snowflakeAt(1786502869340)))
  }
}
