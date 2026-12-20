package me.palmdevs.isocord.notifications.notify

import android.content.Context
import me.palmdevs.isocord.network.RelationshipType
import me.palmdevs.isocord.network.ScheduledEventStatus
import me.palmdevs.isocord.notifications.Handover
import me.palmdevs.isocord.notifications.gateway.AppVisibility
import me.palmdevs.isocord.notifications.gateway.CallEvent
import me.palmdevs.isocord.notifications.gateway.GatewayDispatch
import me.palmdevs.isocord.notifications.gateway.RawChannel
import me.palmdevs.isocord.notifications.gateway.RawMessage
import me.palmdevs.isocord.notifications.gateway.RawPresence
import me.palmdevs.isocord.notifications.gateway.RawRelationship
import me.palmdevs.isocord.notifications.gateway.ReactionAdd
import me.palmdevs.isocord.notifications.gateway.ReadySupplemental
import me.palmdevs.isocord.notifications.gateway.ScheduledEvent
import me.palmdevs.isocord.notifications.gateway.ScheduledEventUser
import me.palmdevs.isocord.voice.telecom.IncomingCalls

/**
 * What a session's dispatches notify, by one set of rules for both sessions: the background one (GatewayService) and
 * the app's, which JS forwards while in front ([AppSession]). Holds the session's started events.
 */
class SessionNotifier(
  private val context: Context,
  private val userId: String,
  private val inApp: Boolean,
  private val handover: Handover = Handover.forAccount(userId),
) {
  /** Events already announced as starting: GUILD_SCHEDULED_EVENT_UPDATE repeats while one is active. */
  private val startedEvents = HashSet<String>()

  /** This session serves the notifications now: the app's when active and in front/call, else the background one. */
  private val live
    get() =
      if (inApp) AppVisibility.isPausedFor(userId)
      else !AppVisibility.isPausedFor(userId)

  /**
   * Notifies about a dispatch, if it calls for one. [state] already knows the dispatch's place. Events heard again by
   * the resume after the hand-over were the other session's to notify ([Handover]). Returns whether a MESSAGE_CREATE
   * notifies, posted or not (system notifications off).
   */
  fun onDispatch(dispatch: GatewayDispatch, state: NotificationState, account: AccountConfig): Boolean {
    val replayed = !live || handover.replaying(inApp)
    state.friendNicknamesInServers = NotificationPrefs.friendNicknamesInServers(context)
    when (dispatch.type) {
      "MESSAGE_CREATE" -> return onMessage(dispatch.decode(RawMessage.serializer()), state, account)
      "THREAD_CREATE" -> onThread(dispatch.decode(RawChannel.serializer()), state, account, replayed)
      "CALL_CREATE", "CALL_UPDATE" -> onCall(dispatch.decode(CallEvent.serializer()), state, account)
      "CALL_DELETE" -> IncomingCalls.stop(context, dispatch.decode(CallEvent.serializer()).channel_id, accountId = userId)
      "RELATIONSHIP_ADD", "RELATIONSHIP_UPDATE" ->
        onRelationship(dispatch.decode(RawRelationship.serializer()), dispatch.type == "RELATIONSHIP_ADD", state, account, replayed)
      "RELATIONSHIP_REMOVE" -> {
        val id = dispatch.decode(RawRelationship.serializer()).id
        state.onRelationshipRemove(id)
        cancel(AlertTag.friend(id))
      }
      "MESSAGE_REACTION_ADD" -> onReaction(dispatch.decode(ReactionAdd.serializer()), state, account, replayed)
      "READY_SUPPLEMENTAL" ->
        dispatch.decode(ReadySupplemental.serializer()).merged_presences?.friends?.forEach { state.onPresence(it) }
      "PRESENCE_UPDATE" -> onPresence(dispatch.decode(RawPresence.serializer()), state, account, replayed)
      "GUILD_SCHEDULED_EVENT_USER_ADD", "GUILD_SCHEDULED_EVENT_USER_REMOVE" ->
        state.onEventUser(dispatch.decode(ScheduledEventUser.serializer()), dispatch.type == "GUILD_SCHEDULED_EVENT_USER_ADD")
      "GUILD_SCHEDULED_EVENT_UPDATE" -> onEvent(dispatch.decode(ScheduledEvent.serializer()), state, account, replayed)
    }
    return false
  }

  private fun onMessage(message: RawMessage, state: NotificationState, account: AccountConfig): Boolean {
    // Replayed by the resume: the other session notified it, or it came while the app was away.
    if (!live || handover.replayed(snowflakeTime(message.id), inApp)) return false
    val channel = state.channels[message.channel_id] ?: return false
    if (!state.shouldNotify(message, channel)) return false
    if (NotificationPrefs.enabled(context, userId))
      MessageNotifier.post(context, describe(message, channel, state, account), NotificationPrefs.everyMessage(context, userId), inApp)
    return true
  }

  /** A new post in a forum set to notify on all messages ([NotificationState.forumPostNotifies]). */
  private fun onThread(thread: RawChannel, state: NotificationState, account: AccountConfig, replayed: Boolean) {
    state.onChannel(thread)
    if (replayed || !state.forumPostNotifies(thread)) return
    val forum = state.channels[thread.parent_id] ?: return
    alert(forumAlert(thread, forum, state, account))
  }

  /**
   * An incoming call while it rings the account ([IncomingCalls]); gone once it doesn't. Not held back by a replay.
   * A call that rings during a call is left alone ([IncomingCalls.ring]).
   */
  private fun onCall(call: CallEvent, state: NotificationState, account: AccountConfig) {
    val channelId = call.channel_id
    if (state.selfId !in call.ringingIds()) return IncomingCalls.stop(context, channelId)
    val channel = state.channels[channelId] ?: return
    if (!live || state.dnd || state.muted(channel)) return
    if (!NotificationPrefs.enabled(context, userId) || !NotificationPrefs.kindEnabled(context, userId, NotificationKind.CALLS)) return
    IncomingCalls.ring(context, incomingRing(call, channel, state, account))
  }

  /** An incoming request, or an outgoing one that became a friend. A request answered elsewhere goes. */
  private fun onRelationship(
    relationship: RawRelationship,
    added: Boolean,
    state: NotificationState,
    account: AccountConfig,
    replayed: Boolean,
  ) {
    val previous = state.onRelationship(relationship)
    if (relationship.type != RelationshipType.INCOMING_REQUEST) cancel(AlertTag.friend(relationship.id))
    if (!added || replayed || state.dnd) return
    val user = state.users[relationship.id] ?: return
    when {
      relationship.type == RelationshipType.INCOMING_REQUEST -> alert(friendAlert(user, false, account))
      relationship.type == RelationshipType.FRIEND && previous == RelationshipType.OUTGOING_REQUEST ->
        alert(friendAlert(user, true, account))
    }
  }

  /** ReactionNotification, for the account's own messages. */
  private fun onReaction(reaction: ReactionAdd, state: NotificationState, account: AccountConfig, replayed: Boolean) {
    if (reaction.message_author_id != state.selfId || reaction.user_id == state.selfId) return
    val channel = state.channels[reaction.channel_id] ?: return
    if (replayed || state.dnd || state.muted(channel) || !state.reactionNotifies(channel)) return
    alert(reactionAlert(reaction, channel, state, account))
  }

  /** CUSTOM_STATUS_UPDATE, "status updates from people you talk to": friends with an open DM. */
  private fun onPresence(presence: RawPresence, state: NotificationState, account: AccountConfig, replayed: Boolean) {
    // Learned even when it doesn't notify, so the next change is told from this one.
    val status = state.onPresence(presence) ?: return
    if (replayed || state.dnd || !state.statusesNotify) return
    val channel = state.directMessage(presence.id ?: return) ?: return
    val user = state.users[presence.id] ?: return
    if (!state.muted(channel)) alert(statusAlert(user, state.nameOf(user.id, user.name), status, channel, account))
  }

  private fun onEvent(event: ScheduledEvent, state: NotificationState, account: AccountConfig, replayed: Boolean) {
    // An event that is over (or recurs) may start again.
    if (event.status != ScheduledEventStatus.ACTIVE) {
      startedEvents.remove(event.id)
      return
    }
    if (!startedEvents.add(event.id) || replayed || state.dnd || state.guildMuted(event.guild_id)) return
    alert(eventAlert(event, state, account))
  }

  private fun alert(alert: Alert) {
    if (NotificationPrefs.enabled(context, userId)) MessageNotifier.alert(context, alert, inApp)
  }

  private fun cancel(tag: String) = MessageNotifier.cancelAlert(context, userId, tag)
}
