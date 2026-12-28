package com.margelo.nitro.isocord

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.PowerManager
import android.provider.Settings
import android.util.Log
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.ReactApplicationContext
import com.google.firebase.messaging.FirebaseMessaging
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.serialization.SerializationException
import kotlinx.serialization.decodeFromString
import me.palmdevs.isocord.core.AppJson
import me.palmdevs.isocord.notifications.Handover
import me.palmdevs.isocord.notifications.NotificationDelivery
import me.palmdevs.isocord.notifications.gateway.AppVisibility
import me.palmdevs.isocord.notifications.notify.AccountConfig
import me.palmdevs.isocord.notifications.notify.AppSession
import me.palmdevs.isocord.notifications.notify.DispatchContext
import me.palmdevs.isocord.notifications.notify.MessageNotifier
import me.palmdevs.isocord.notifications.notify.NotificationPrefs
import me.palmdevs.isocord.notifications.push.pushAvailable

private const val TAG = "IsocordNotifications"

/** JS side of the background notifications (src/native/specs/IsocordNotifications.nitro.ts). */
@DoNotStrip
@Keep
class HybridIsocordNotifications : HybridIsocordNotificationsSpec() {
  private val context: ReactApplicationContext =
    NitroModules.applicationContext ?: error("NitroModules.applicationContext is null")

  /** Serializes AppSession dispatches off the JS thread, matching TurboModule's single native modules thread. */
  @OptIn(ExperimentalCoroutinesApi::class)
  private val dispatchScope = CoroutineScope(SupervisorJob() + Dispatchers.Default.limitedParallelism(1))

  /** The app's own foreground session, for the account [setActiveAccount] last set. */
  @Volatile private var app: AppSession? = null

  override fun configure(account: String) {
    val next = AppJson.decodeFromString<AccountConfig>(account)
    NotificationPrefs.upsertAccount(context, next)
    app?.takeIf { it.account.userId == next.userId }?.let { it.account = next }
    MessageNotifier.ensureChannels(context, next)
    // A running service reconnects only if this account is enabled and its token changed.
    NotificationDelivery.sync(context)
  }

  override fun setActiveAccount(userId: String?) {
    NotificationPrefs.setActiveUserId(context, userId)
    AppVisibility.setActiveUser(userId)
    app =
      if (userId == null) null
      else
        app?.takeIf { it.account.userId == userId }
          ?: NotificationPrefs.account(context, userId)?.let { AppSession(context, it) }
    NotificationDelivery.sync(context)
  }

  override fun removeAccount(userId: String) {
    if (app?.account?.userId == userId) app = null
    NotificationPrefs.removeAccount(context, userId)
    Handover.remove(userId)
    MessageNotifier.cancelAccount(context, userId)
    NotificationDelivery.sync(context)
  }

  override fun clearAccount() {
    app = null
    AppVisibility.setActiveUser(null)
    NotificationPrefs.clearAccounts(context)
    MessageNotifier.cancelAll(context)
    NotificationDelivery.sync(context)
  }

  override fun dispatch(userId: String, type: String, event: String, dispatchContext: String): Promise<Boolean> {
    val currentApp = app?.takeIf { it.account.userId == userId } ?: return Promise.resolved(false)
    return Promise.async(dispatchScope) {
      try {
        currentApp.dispatch(type, event, AppJson.decodeFromString<DispatchContext>(dispatchContext))
      } catch (e: SerializationException) {
        Log.w(TAG, "forwarded $type failed: ${e.javaClass.simpleName}")
        false
      }
    }
  }

  override fun ack(userId: String, channelId: String, messageId: String) =
    MessageNotifier.ack(context, userId, channelId, messageId)

  override fun kindEnabled(userId: String, kind: String) = NotificationPrefs.kindEnabled(context, userId, kind)

  override fun setKindEnabled(userId: String, kind: String, enabled: Boolean) =
    NotificationPrefs.setKindEnabled(context, userId, kind, enabled)

  override fun isEnabled(userId: String) = NotificationPrefs.enabled(context, userId)

  override fun setEnabled(userId: String, enabled: Boolean) {
    NotificationPrefs.setEnabled(context, userId, enabled)
    if (!enabled) MessageNotifier.cancelAccount(context, userId)
    NotificationDelivery.sync(context)
  }

  override fun isPushAvailable() = pushAvailable(context)

  override fun usesPush() = NotificationPrefs.usesPush(context)

  override fun setUsesPush(enabled: Boolean) {
    NotificationPrefs.setUsesPush(context, enabled)
    NotificationDelivery.sync(context)
  }

  override fun canReceivePush(): Promise<Boolean> {
    val promise = Promise<Boolean>()
    if (!NotificationPrefs.usesPush(context)) return promise.apply { resolve(false) }
    FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
      if (!task.isSuccessful) Log.w(TAG, "no push token: ${task.exception?.message}")
      promise.resolve(task.isSuccessful)
    }
    return promise
  }

  override fun pushToken(userId: String) =
    NotificationPrefs.registeredDevice(context)?.takeIf { userId in it.accounts }?.token

  override fun isEnabledChosen(userId: String) = NotificationPrefs.enabledChosen(context, userId)

  override fun clearLaunchLink() {
    context.currentActivity?.intent?.data = null
  }

  override fun notifyEveryMessage(userId: String) = NotificationPrefs.everyMessage(context, userId)

  override fun setNotifyEveryMessage(userId: String, enabled: Boolean) =
    NotificationPrefs.setEveryMessage(context, userId, enabled)

  override fun friendNicknamesInServers() = NotificationPrefs.friendNicknamesInServers(context)

  override fun setFriendNicknamesInServers(enabled: Boolean) = NotificationPrefs.setFriendNicknamesInServers(context, enabled)

  override fun isIgnoringBatteryOptimizations() =
    context.getSystemService(PowerManager::class.java).isIgnoringBatteryOptimizations(context.packageName)

  @SuppressLint("BatteryLife") // A sideloaded client with a gateway of its own is the case this intent is for.
  override fun requestIgnoreBatteryOptimizations() {
    val intent =
      Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:${context.packageName}"))
        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    (context.currentActivity ?: context).startActivity(intent)
  }

  override fun dispose() {
    dispatchScope.cancel()
    super.dispose()
  }
}
