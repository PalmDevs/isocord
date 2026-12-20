package me.palmdevs.isocord.notifications.notify

import me.palmdevs.isocord.network.ChannelType
import me.palmdevs.isocord.network.RelationshipType
import me.palmdevs.isocord.notifications.gateway.RawActivity
import me.palmdevs.isocord.notifications.gateway.RawChannel
import me.palmdevs.isocord.notifications.gateway.RawEmoji
import me.palmdevs.isocord.notifications.gateway.RawPresence
import me.palmdevs.isocord.notifications.gateway.RawRelationship
import me.palmdevs.isocord.notifications.gateway.RawUser
import me.palmdevs.isocord.notifications.gateway.Ready
import me.palmdevs.isocord.notifications.gateway.SettingsProtoUpdate
import okio.ByteString.Companion.toByteString
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A base64 PreloadedUserSettings message from its bytes. */
private fun proto(vararg bytes: Int) = ByteArray(bytes.size) { bytes[it].toByte() }.toByteString().base64()

/** `notifications` (7) holding `reaction_notifications` (7) and `custom_status_push_notifications` (9). */
private fun settings(reactions: Int, statuses: Int) = proto(0x3a, 4, 0x38, reactions, 0x48, statuses)

class SyncedNotificationsTest {
  private val dm = channel("dm", ChannelType.DM)
  private val group = channel("group", ChannelType.GROUP_DM)
  private val server = channel("server", 0)

  private fun channel(id: String, type: Int) =
    ChannelInfo(id = id, type = type, name = null, guildId = null, parentId = null, recipientIds = emptyList())

  private fun ready(proto: String? = null) = Ready(session_id = "s", user = RawUser("me", "me"), user_settings_proto = proto)

  private fun presence(
    text: String?,
    status: String = "online",
    id: String = "friend",
    timestamp: Long? = null,
  ) =
    RawPresence(
      user_id = id,
      status = status,
      activities = listOfNotNull(text?.let { RawActivity(type = 4, state = it) }),
      processed_at_timestamp = timestamp,
    )

  private fun withFriend() =
    NotificationState("me").apply { onRelationships(listOf(RawRelationship("friend", RelationshipType.FRIEND))) }

  @Test
  fun readsTheNotificationsCategory() {
    assertEquals(SyncedNotificationSettings(1, 2), readNotificationSettings(settings(1, 2)))
  }

  @Test
  fun skipsOtherCategoriesAndFields() {
    // Category 6 of 2 bytes, then notifications with a wrapper (1), a fixed64 (6) and the reactions.
    val bytes = proto(0x32, 2, 0x08, 1, 0x3a, 15, 0x0a, 2, 0x08, 1, 0x31, 1, 2, 3, 4, 5, 6, 7, 8, 0x38, 2)
    assertEquals(SyncedNotificationSettings(2, 0), readNotificationSettings(bytes))
  }

  @Test
  fun aMessageWithoutTheCategoryTellsNothing() {
    assertNull(readNotificationSettings(proto(0x32, 2, 0x08, 1)))
    assertNull(readNotificationSettings(""))
  }

  @Test
  fun anEmptyCategoryIsAtItsDefaults() {
    assertEquals(SyncedNotificationSettings(), readNotificationSettings(proto(0x3a, 0)))
  }

  @Test
  fun unreadableMessagesTellNothing() {
    assertNull(readNotificationSettings("not base64!"))
    assertNull(readNotificationSettings(proto(0x3a, 40, 0x38)))
    assertNull(readNotificationSettings(proto(0x3b, 1)))
    assertNull(readNotificationSettings(proto(0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff)))
  }

  @Test
  fun reactionsFollowTheSetting() {
    val state = NotificationState()
    fun notifies(reactions: Int): List<Boolean> {
      state.onReady(ready(settings(reactions, 0)))
      return listOf(dm, group, server).map(state::reactionNotifies)
    }
    assertEquals(listOf(true, true, true), notifies(0))
    assertEquals(listOf(true, true, false), notifies(1))
    assertEquals(listOf(false, false, false), notifies(2))
  }

  @Test
  fun readyWithoutSettingsGoesBackToTheDefaults() {
    val state = NotificationState()
    state.onReady(ready(settings(2, 2)))
    state.onReady(ready())
    assertTrue(state.reactionNotifies(server))
    assertTrue(state.statusesNotify)
  }

  @Test
  fun updatesKeepWhatAPartialOneLacks() {
    val state = NotificationState()
    state.onReady(ready(settings(2, 2)))
    fun update(type: Int, proto: String) = state.onSettingsProto(SettingsProtoUpdate(SettingsProtoUpdate.Settings(type, proto)))
    update(1, proto(0x32, 2, 0x08, 1))
    assertFalse(state.reactionNotifies(dm))
    // Frecency settings (2) use the same field numbers for other things.
    update(2, settings(0, 0))
    assertFalse(state.reactionNotifies(dm))
    update(1, settings(0, 1))
    assertTrue(state.reactionNotifies(server))
    assertTrue(state.statusesNotify)
  }

  @Test
  fun theAppsSettingsAreLearned() {
    val state = NotificationState("me")
    state.learn(DispatchContext(synced = SyncedNotificationSettings(reactions = 2, statuses = 2)))
    assertFalse(state.reactionNotifies(dm))
    assertFalse(state.statusesNotify)
    state.learn(DispatchContext())
    assertFalse(state.statusesNotify)
  }

  @Test
  fun aNewStatusNotifies() {
    val state = withFriend()
    assertNull(state.onPresence(presence("old", timestamp = 1), now = 0))
    assertEquals("new", state.onPresence(presence("new", timestamp = 2), now = STATUS_SETTLE_MS))
  }

  @Test
  fun aFirstStatusNotifies() {
    val state = withFriend()
    state.onPresence(presence(null, timestamp = 1), now = 0)
    assertEquals("new", state.onPresence(presence("new", timestamp = 2), now = STATUS_SETTLE_MS))
  }

  @Test
  fun repeatsAndClearsDoNotNotify() {
    val state = withFriend()
    state.onPresence(presence("same"))
    assertNull(state.onPresence(presence("same")))
    assertNull(state.onPresence(presence(null)))
  }

  @Test
  fun aRepeatedPresenceWithoutTheStatusKeepsIt() {
    val state = withFriend()
    state.onPresence(presence("same"))
    // The same presence for another server, its activities left out.
    assertNull(state.onPresence(RawPresence(user_id = "friend", status = "idle")))
    assertNull(state.onPresence(presence("same", status = "online")))
  }

  @Test
  fun aCopiesOrderDoesNotMakeComingBackAChange() {
    val state = withFriend()
    state.onPresence(presence("old", timestamp = 1))
    state.onPresence(presence(null, status = "offline"))
    // The copy without activities, then the same presence again, both at one timestamp.
    assertNull(state.onPresence(presence(null, status = "idle", timestamp = 2)))
    assertNull(state.onPresence(presence("away", status = "idle", timestamp = 2)))
    state.onPresence(presence(null, status = "offline"))
    // The same, the other way around.
    assertNull(state.onPresence(presence("away", status = "dnd", timestamp = 3)))
    assertNull(state.onPresence(presence(null, status = "dnd", timestamp = 3)))
  }

  @Test
  fun aNewTimestampIsANewStatus() {
    val state = withFriend()
    state.onPresence(presence("old", timestamp = 1), now = 0)
    assertEquals("new", state.onPresence(presence("new", timestamp = 2), now = STATUS_SETTLE_MS))
    assertNull(state.onPresence(presence("old", timestamp = 1), now = STATUS_SETTLE_MS))
  }

  @Test
  fun comingOnlineDoesNotNotify() {
    val state = withFriend()
    state.onPresence(presence("old"))
    assertNull(state.onPresence(presence(null, status = "offline")))
    assertNull(state.onPresence(presence("set while away")))
  }

  @Test
  fun aStatusSentJustAfterComingOnlineDoesNotNotify() {
    val state = withFriend()
    // Their session connecting, without a timestamp or the status, then the status from their client.
    state.onPresence(presence(null), now = 0)
    assertNull(state.onPresence(presence("set before", timestamp = 1), now = 1_000))
    assertEquals("new", state.onPresence(presence("new", timestamp = 2), now = STATUS_SETTLE_MS))
  }

  @Test
  fun aNewSessionsOldStatusDoesNotNotify() {
    val state = withFriend()
    state.onPresence(presence("current", timestamp = 1), now = 0)
    val connected = 10 * STATUS_SETTLE_MS
    // Another of their sessions connects, sends an old status, then catches up.
    assertNull(state.onPresence(presence("current"), now = connected))
    assertNull(state.onPresence(presence("old", timestamp = 2), now = connected + 400))
    assertNull(state.onPresence(presence("current", timestamp = 3), now = connected + 800))
    assertEquals("new", state.onPresence(presence("new", timestamp = 4), now = connected + STATUS_SETTLE_MS))
  }

  @Test
  fun aPresenceWithoutATimestampDoesNotNotify() {
    val state = withFriend()
    state.onPresence(presence("old", timestamp = 1), now = 0)
    assertNull(state.onPresence(presence("new"), now = STATUS_SETTLE_MS))
  }

  @Test
  fun aPresenceWithoutATimestampKeepsTheOrder() {
    val state = withFriend()
    state.onPresence(presence("current", timestamp = 2), now = 0)
    state.onPresence(presence("current"), now = 0)
    assertNull(state.onPresence(presence("older", timestamp = 1), now = 2 * STATUS_SETTLE_MS))
    assertEquals("new", state.onPresence(presence("new", timestamp = 3), now = 2 * STATUS_SETTLE_MS))
  }

  @Test
  fun readyForgetsTheStatuses() {
    val state = withFriend()
    state.onPresence(presence("old"))
    state.onReady(ready())
    state.onRelationships(listOf(RawRelationship("friend", RelationshipType.FRIEND)))
    assertNull(state.onPresence(presence("new")))
  }

  @Test
  fun aNewSessionForgetsTheStatuses() {
    val state = withFriend()
    state.onPresence(presence("old"))
    state.forgetStatuses()
    assertNull(state.onPresence(presence("new")))
  }

  @Test
  fun onlyFriendsNotify() {
    val state = withFriend()
    state.onPresence(presence("old", id = "stranger"))
    assertNull(state.onPresence(presence("new", id = "stranger")))
  }

  @Test
  fun theEmojiIsPartOfTheStatus() {
    val state = withFriend()
    var timestamp = 1L
    fun emoji(emoji: RawEmoji, text: String? = null) =
      state.onPresence(
        RawPresence(
          user_id = "friend",
          status = "idle",
          activities = listOf(RawActivity(type = 4, state = text, emoji = emoji)),
          processed_at_timestamp = ++timestamp,
        ),
        now = STATUS_SETTLE_MS,
      )
    state.onPresence(presence(null, timestamp = timestamp), now = 0)
    assertEquals("🎉", emoji(RawEmoji(name = "🎉")))
    assertEquals("🎉 hi", emoji(RawEmoji(name = "🎉"), "hi"))
    assertEquals(":party: hi", emoji(RawEmoji(id = "1", name = "party"), "hi"))
  }

  @Test
  fun otherActivitiesAreNotStatuses() {
    val state = withFriend()
    state.onPresence(presence("status"))
    val playing = RawPresence(user_id = "friend", status = "online", activities = listOf(RawActivity(0, "In a match"), RawActivity(4, "status")))
    assertNull(state.onPresence(playing))
  }

  @Test
  fun theDirectMessageIsTheOneWithTheUserAlone() {
    val state = NotificationState("me")
    state.onChannel(RawChannel(id = "g", type = ChannelType.GROUP_DM, recipient_ids = listOf("friend")))
    assertNull(state.directMessage("friend"))
    state.onChannel(RawChannel(id = "d", type = ChannelType.DM, recipient_ids = listOf("friend")))
    assertEquals("d", state.directMessage("friend")?.id)
  }
}
