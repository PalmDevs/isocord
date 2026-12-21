package me.palmdevs.isocord.notifications.notify

import me.palmdevs.isocord.network.ChannelType
import me.palmdevs.isocord.network.GuildMemberFlags
import me.palmdevs.isocord.network.Permission
import me.palmdevs.isocord.notifications.gateway.RawUser
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

private const val GUILD = "g"
private const val ME = "me"

// canSend and isAppDm decide whether a notification offers Reply (getDirectReplyAction).
class ChannelPermissionsTest {
  private val text = ChannelInfo(id = "c", type = ChannelType.GUILD_TEXT, name = "general", guildId = GUILD, parentId = null, recipientIds = emptyList())

  private fun state(everyone: Long, change: (GuildInfo) -> GuildInfo = { it }): NotificationState {
    val state = NotificationState(ME)
    state.guilds[GUILD] =
      change(
        GuildInfo(
          name = "Guild",
          defaultNotifications = null,
          myRoles = emptySet(),
          roleNames = emptyMap(),
          ownerId = "owner",
          rolePermissions = mapOf(GUILD to everyone.toString()),
        )
      )
    state.channels[text.id] = text
    return state
  }

  private val send = Permission.VIEW_CHANNEL or Permission.SEND_MESSAGES

  @Test
  fun memberSends() = assertTrue(state(send).canSend(text))

  @Test
  fun pendingOrLurkingOnlyReads() {
    assertFalse(state(send) { it.copy(pending = true) }.canSend(text))
    assertFalse(state(send) { it.copy(lurking = true) }.canSend(text))
  }

  @Test
  fun timeoutUntilItEnds() {
    assertFalse(state(send) { it.copy(timeoutUntil = "2999-01-01T00:00:00.000000+00:00") }.canSend(text))
    assertTrue(state(send) { it.copy(timeoutUntil = "2000-01-01T00:00:00+00:00") }.canSend(text))
  }

  @Test
  fun quarantineSparesAdministrators() {
    val flags = GuildMemberFlags.AUTOMOD_QUARANTINED_BIO
    assertFalse(state(send) { it.copy(memberFlags = flags) }.canSend(text))
    assertTrue(state(send or Permission.ADMINISTRATOR) { it.copy(memberFlags = flags) }.canSend(text))
  }

  @Test
  fun appDmTakesNoReply() {
    val state = NotificationState(ME)
    state.users["bot"] = state.user(RawUser(id = "bot", username = "app", bot = true))
    state.users["friend"] = state.user(RawUser(id = "friend", username = "friend"))
    val dm = { id: String -> ChannelInfo(id = "dm-$id", type = ChannelType.DM, name = null, guildId = null, parentId = null, recipientIds = listOf(id)) }
    assertTrue(state.isAppDm(dm("bot")))
    assertFalse(state.isAppDm(dm("friend")))
  }
}
