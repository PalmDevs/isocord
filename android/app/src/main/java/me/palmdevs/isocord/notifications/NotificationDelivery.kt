package me.palmdevs.isocord.notifications

import android.content.Context
import me.palmdevs.isocord.notifications.gateway.GatewayService
import me.palmdevs.isocord.notifications.push.PushRegistration

/** How notifications arrive in the background: Discord's push, or connections of Isocord's own. Never both. */
object NotificationDelivery {
  /** Makes both ways match the settings and accounts (NotificationPrefs). */
  fun sync(context: Context) {
    GatewayService.sync(context)
    PushRegistration.sync(context)
  }
}
