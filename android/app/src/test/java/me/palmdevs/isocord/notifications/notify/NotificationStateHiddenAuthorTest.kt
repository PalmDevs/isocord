package me.palmdevs.isocord.notifications.notify

import me.palmdevs.isocord.core.AppJson
import me.palmdevs.isocord.network.ChannelType
import me.palmdevs.isocord.notifications.gateway.RawMessage
import me.palmdevs.isocord.notifications.gateway.RawRelationship
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

private const val ME = "1"
private const val AUTHOR = "2"

// NotificationState.shouldNotify drops messages from blocked and ignored authors, as relationships decoded from JSON.
class NotificationStateHiddenAuthorTest {
  private val dm = ChannelInfo(id = "dm", type = ChannelType.DM, name = null, guildId = null, parentId = null, recipientIds = listOf(AUTHOR))

  private val message = AppJson.decodeFromString(
    RawMessage.serializer(),
    """{"id":"10","channel_id":"dm","author":{"id":"$AUTHOR"},"type":0}""",
  )

  private fun relationship(json: String) = AppJson.decodeFromString(RawRelationship.serializer(), json)

  @Test
  fun notifiesWithoutRelationship() {
    assertTrue(NotificationState(ME).shouldNotify(message, dm))
  }

  @Test
  fun ignoredAuthorFromUpdateDoesNotNotify() {
    val state = NotificationState(ME)
    state.onRelationship(relationship("""{"id":"$AUTHOR","type":1,"user_ignored":true}"""))
    assertFalse(state.shouldNotify(message, dm))
    state.onRelationship(relationship("""{"id":"$AUTHOR","type":1,"user_ignored":false}"""))
    assertTrue(state.shouldNotify(message, dm))
  }

  @Test
  fun ignoredAuthorFromReadyDoesNotNotify() {
    val state = NotificationState(ME)
    state.onRelationships(listOf(relationship("""{"id":"$AUTHOR","type":0,"user_ignored":true}""")))
    assertFalse(state.shouldNotify(message, dm))
  }

  @Test
  fun blockedAuthorDoesNotNotify() {
    val state = NotificationState(ME)
    state.onRelationship(relationship("""{"id":"$AUTHOR","type":2}"""))
    assertFalse(state.shouldNotify(message, dm))
  }

  @Test
  fun removedRelationshipNotifiesAgain() {
    val state = NotificationState(ME)
    state.onRelationship(relationship("""{"id":"$AUTHOR","type":2,"user_ignored":true}"""))
    state.onRelationshipRemove(AUTHOR)
    assertTrue(state.shouldNotify(message, dm))
  }

  // READY replaces the known relationships, ignores included.
  @Test
  fun readyForgetsEarlierIgnores() {
    val state = NotificationState(ME)
    state.onRelationship(relationship("""{"id":"$AUTHOR","type":0,"user_ignored":true}"""))
    state.onRelationships(emptyList())
    assertTrue(state.shouldNotify(message, dm))
  }
}
