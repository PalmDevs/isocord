package me.palmdevs.isocord.notifications.push

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import me.palmdevs.isocord.notifications.notify.MessageNotifier

/** Receives Discord's pushes. Firebase starts the process for one, without JS. */
class PushService : FirebaseMessagingService() {
  override fun onNewToken(token: String) = PushRegistration.sync(this)

  override fun onMessageReceived(message: RemoteMessage) {
    PushNotifier.onPush(this, Push(message.data, message.sentTime))
    // The process may be frozen once this returns.
    MessageNotifier.awaitPosted()
  }
}
