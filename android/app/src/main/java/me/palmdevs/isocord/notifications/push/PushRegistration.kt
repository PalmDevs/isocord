package me.palmdevs.isocord.notifications.push

import android.content.Context
import android.util.Log
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailabilityLight
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import com.google.firebase.installations.FirebaseInstallations
import com.google.firebase.messaging.FirebaseMessaging
import java.util.concurrent.ExecutionException
import java.util.concurrent.TimeUnit
import java.util.concurrent.TimeoutException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import me.palmdevs.isocord.core.decodeOrNull
import me.palmdevs.isocord.network.ApiPath
import me.palmdevs.isocord.notifications.notify.AccountConfig
import me.palmdevs.isocord.notifications.notify.DiscordRest
import me.palmdevs.isocord.notifications.notify.NotificationPrefs
import me.palmdevs.isocord.notifications.notify.RegisteredDevice

private const val TAG = "IsocordPush"

/** getDevicePushProvider on Android. */
private const val PROVIDER = "gcm"
/** The app Discord's Firebase sender belongs to. */
private const val BUNDLE_ID = "com.discord"
private const val TOKEN_TIMEOUT_S = 30L

/** Returns whether Google Play Services can deliver pushes on this device. */
fun pushAvailable(context: Context): Boolean =
  GoogleApiAvailabilityLight.getInstance().isGooglePlayServicesAvailable(context) == ConnectionResult.SUCCESS

/** GET /users/@me/devices/sync-token. */
@Serializable private class SyncToken(val token: String)

/** PUT /users/@me/devices/sync. */
@Serializable private class SyncResult(val invalid_push_sync_tokens: List<String> = emptyList())

/** Tells Discord which accounts push to this device (PushNotificationActionCreators). */
object PushRegistration {
  /** One at a time, as every step depends on what Discord was last told. */
  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO.limitedParallelism(1))

  /** Registered since the process started. Each start registers again, in case Discord dropped the device. */
  @Volatile private var confirmed: RegisteredDevice? = null

  /** Registers the accounts that use push, and unregisters the rest. A failure is retried at the next call. */
  fun sync(context: Context) {
    val app = context.applicationContext
    scope.launch {
      try {
        update(app)
      } catch (e: ExecutionException) {
        Log.w(TAG, "push token failed: ${e.cause?.javaClass?.simpleName}: ${e.cause?.message}")
      } catch (e: TimeoutException) {
        Log.w(TAG, "push token timed out")
      }
    }
  }

  private fun update(context: Context) {
    val accounts = NotificationPrefs.pushAccounts(context)
    val held = NotificationPrefs.registeredDevice(context)
    if (held != null && held.accounts.keys != accounts.mapTo(HashSet()) { it.userId }) forget(context, held)
    if (accounts.isEmpty()) return
    val token = await(FirebaseMessaging.getInstance().token)
    val wanted = RegisteredDevice(token, accounts.associate { it.userId to it.token.hashCode() })
    if (wanted == confirmed) return
    // Saved first: a request that fails here may still have reached Discord.
    NotificationPrefs.setRegisteredDevice(context, wanted)
    if (!register(context, accounts, token)) return
    confirmed = wanted
    Log.i(TAG, "device registered for ${accounts.size} accounts")
  }

  /**
   * Ends the registration, and the push identity with it. The next accounts get a new one, so Discord can't match them
   * to these by their token. Throws before the device is dropped when Google can't be reached.
   */
  private fun forget(context: Context, device: RegisteredDevice) {
    confirmed = null
    // Accounts logged out since are skipped: `logout` unregisters those.
    for (account in device.accounts.keys.mapNotNull { NotificationPrefs.account(context, it) })
      DiscordRest.send(account, "DELETE", ApiPath.DEVICES, device(device.token))
    // Ends delivery even where Discord could not be told.
    await(FirebaseMessaging.getInstance().deleteToken())
    // A token starts with its installation's id, which would stay the same.
    await(FirebaseInstallations.getInstance().delete())
    NotificationPrefs.setRegisteredDevice(context, null)
    Log.i(TAG, "device unregistered")
  }

  /** registerDevice for one account. syncDevice for several, as a device registered twice belongs to the last account. */
  private fun register(context: Context, accounts: List<AccountConfig>, token: String): Boolean {
    accounts.singleOrNull()?.let { return DiscordRest.post(it, ApiPath.DEVICES, registration(token)) }
    val activeUserId = NotificationPrefs.activeUserId(context)
    val ordered = accounts.sortedByDescending { it.userId == activeUserId }
    val syncTokens =
      ordered.map { account ->
        DiscordRest.get(account, ApiPath.DEVICES_SYNC_TOKEN)?.let { decodeOrNull(SyncToken.serializer(), it) }?.token
      }
    val body =
      JsonObject(registration(token) + buildJsonObject {
        putJsonArray("push_sync_tokens") { syncTokens.filterNotNull().forEach { add(JsonPrimitive(it)) } }
      })
    val sender = ordered[syncTokens.indexOfFirst { it != null }.takeIf { it >= 0 } ?: return false]
    val response = DiscordRest.send(sender, "PUT", ApiPath.DEVICES_SYNC, body) ?: return false
    val invalid = decodeOrNull(SyncResult.serializer(), response)?.invalid_push_sync_tokens.orEmpty()
    if (invalid.isNotEmpty()) Log.w(TAG, "${invalid.size} sync tokens refused")
    return invalid.isEmpty() && null !in syncTokens
  }

  private fun device(token: String) = buildJsonObject {
    put("provider", PROVIDER)
    put("token", token)
  }

  private fun registration(token: String) =
    JsonObject(device(token) + buildJsonObject {
      put("bypass_server_throttling_supported", true)
      put("bundle_id", BUNDLE_ID)
    })

  private fun <T> await(task: Task<T>): T = Tasks.await(task, TOKEN_TIMEOUT_S, TimeUnit.SECONDS)
}
