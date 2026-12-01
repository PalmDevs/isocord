package me.palmdevs.isocord.notifications.notify

import me.palmdevs.isocord.network.ChannelType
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

/** `notifications` (7) holding `reaction_notifications` (7). */
private fun settings(reactions: Int) = proto(0x3a, 2, 0x38, reactions)

class SyncedNotificationsTest {
  private val dm = channel("dm", ChannelType.DM)
  private val group = channel("group", ChannelType.GROUP_DM)
  private val server = channel("server", 0)

  private fun channel(id: String, type: Int) =
    ChannelInfo(id = id, type = type, name = null, guildId = null, parentId = null, recipientIds = emptyList())

  private fun ready(proto: String? = null) = Ready(session_id = "s", user = RawUser("me", "me"), user_settings_proto = proto)

  @Test
  fun readsTheNotificationsCategory() {
    assertEquals(SyncedNotificationSettings(1), readNotificationSettings(settings(1)))
  }

  @Test
  fun skipsOtherCategoriesAndFields() {
    // Category 6 of 2 bytes, then notifications with a wrapper (1), a fixed64 (6) and the reactions.
    val bytes = proto(0x32, 2, 0x08, 1, 0x3a, 15, 0x0a, 2, 0x08, 1, 0x31, 1, 2, 3, 4, 5, 6, 7, 8, 0x38, 2)
    assertEquals(SyncedNotificationSettings(2), readNotificationSettings(bytes))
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
      state.onReady(ready(settings(reactions)))
      return listOf(dm, group, server).map(state::reactionNotifies)
    }
    assertEquals(listOf(true, true, true), notifies(0))
    assertEquals(listOf(true, true, false), notifies(1))
    assertEquals(listOf(false, false, false), notifies(2))
  }

  @Test
  fun readyWithoutSettingsGoesBackToTheDefaults() {
    val state = NotificationState()
    state.onReady(ready(settings(2)))
    state.onReady(ready())
    assertTrue(state.reactionNotifies(server))
  }

  @Test
  fun updatesKeepWhatAPartialOneLacks() {
    val state = NotificationState()
    state.onReady(ready(settings(2)))
    fun update(type: Int, proto: String) = state.onSettingsProto(SettingsProtoUpdate(SettingsProtoUpdate.Settings(type, proto)))
    update(1, proto(0x32, 2, 0x08, 1))
    assertFalse(state.reactionNotifies(dm))
    // Frecency settings (2) use the same field numbers for other things.
    update(2, settings(0))
    assertFalse(state.reactionNotifies(dm))
    update(1, settings(0))
    assertTrue(state.reactionNotifies(server))
  }

  @Test
  fun theAppsSettingsAreLearned() {
    val state = NotificationState("me")
    state.learn(DispatchContext(synced = SyncedNotificationSettings(reactions = 2)))
    assertFalse(state.reactionNotifies(dm))
    state.learn(DispatchContext())
    assertFalse(state.reactionNotifies(dm))
  }
}
