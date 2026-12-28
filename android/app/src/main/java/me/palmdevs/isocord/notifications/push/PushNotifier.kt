package me.palmdevs.isocord.notifications.push

import android.content.Context
import android.util.Log
import me.palmdevs.isocord.notifications.gateway.AppVisibility
import me.palmdevs.isocord.notifications.notify.AccountConfig
import me.palmdevs.isocord.notifications.notify.MessageNotifier
import me.palmdevs.isocord.notifications.notify.NotificationKind
import me.palmdevs.isocord.notifications.notify.NotificationPrefs
import me.palmdevs.isocord.notifications.notify.snowflakeAt
import me.palmdevs.isocord.voice.telecom.IncomingCalls

private const val TAG = "IsocordPush"

/** Shows what Discord pushes. Its server has already applied mutes, levels, Do Not Disturb and blocks. */
object PushNotifier {
  fun onPush(context: Context, push: Push) {
    val account = receiver(context, push)
    Log.d(TAG, "push type=${push.type} id=${push["notif_type_id"]} receiver=${account != null}")
    if (account == null) return
    when (push.type) {
      PushType.CHANNEL_ACK ->
        push.channelIds.forEach { MessageNotifier.ack(context, account.userId, it, snowflakeAt(push.sentAt)) }
      PushType.CALL_ACK, PushType.CALL_RING_END ->
        push.channelIds.forEach { IncomingCalls.stop(context, it, accountId = account.userId) }
      // The app's own session serves the account while in front.
      else -> if (!AppVisibility.isPausedFor(account.userId)) show(context, push, account)
    }
  }

  private fun show(context: Context, push: Push, account: AccountConfig) {
    when (push.type) {
      PushType.MESSAGE_CREATE -> {
        val incoming = push.incoming(account) ?: return logSkipped(push)
        MessageNotifier.post(context, incoming, NotificationPrefs.everyMessage(context, account.userId), inApp = false)
      }
      PushType.CALL_RING -> {
        if (!NotificationPrefs.kindEnabled(context, account.userId, NotificationKind.CALLS)) return
        IncomingCalls.ring(context, push.ring(account) ?: return logSkipped(push))
      }
      else -> MessageNotifier.alert(context, push.alert(account) ?: return logSkipped(push), inApp = false)
    }
  }

  /**
   * The account a push is for, null when its notifications are off. Discord names it on devices with several accounts.
   * Without a name it is only certain when a single account is on.
   */
  private fun receiver(context: Context, push: Push): AccountConfig? {
    val accounts = NotificationPrefs.pushAccounts(context)
    val id = push.receiverId ?: return accounts.singleOrNull()
    return accounts.find { it.userId == id }
  }

  private fun logSkipped(push: Push) {
    Log.i(TAG, "push skipped: type=${push.type} id=${push["notif_type_id"]}")
  }
}
