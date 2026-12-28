package me.palmdevs.isocord.notifications.notify

import android.content.Context
import android.util.Base64
import android.util.Log
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.encodeToString
import me.palmdevs.isocord.core.AppJson
import me.palmdevs.isocord.core.decodeOrNull
import me.palmdevs.isocord.notifications.push.pushAvailable

private const val TAG = "IsocordNotifyPrefs"

/**
 * What a background connection needs of one account, written by JS (`configure`) whenever accounts are synced,
 * so the service can reconnect without JS after a reboot or after the system restarts it.
 */
@Serializable
data class AccountConfig(
  val userId: String,
  val username: String = "",
  val token: String,
  val capabilities: Long,
  /** IDENTIFY's `properties`, as JSON: the account's super properties as the app is in the background. */
  val properties: String,
  /** The account headers of REST calls made from a notification (reply, mark as read), built by JS. */
  val headers: Map<String, String> = emptyMap(),
  /** The UI text of the notifications, already translated by JS (`t()`), by key. */
  val strings: Map<String, String>,
) {
  /**
   * Returns [headers], or for a config saved before JS sent them (an update before the app is opened) the token and
   * the super properties, which serve Reply and Mark as read.
   */
  fun requestHeaders(): Map<String, String> =
    headers.ifEmpty {
      mapOf("Authorization" to token, "X-Super-Properties" to Base64.encodeToString(properties.toByteArray(), Base64.NO_WRAP))
    }

  /** Returns the text under `key`, or "" with a warning when JS sent none. */
  fun string(key: String): String =
    strings[key]
      ?: run {
        Log.w(TAG, "missing string: $key")
        ""
      }
}

/**
 * The kinds of notification that can be turned off one by one, under "Notify me about" (the NOTIF_SETTINGS the
 * official app lists by category).
 */
object NotificationKind {
  const val CALLS = "calls"
  const val DIRECT_MESSAGES = "directMessages"
  const val FRIEND_REQUESTS = "friendRequests"
  const val REACTIONS = "reactions"
  const val MESSAGES = "messages"
  const val FORUM_POSTS = "forumPosts"
  const val EVENTS = "events"
  const val SYSTEM_MESSAGES = "systemMessages"

  /** Every kind, in the order the settings list them. */
  val ALL = listOf(CALLS, DIRECT_MESSAGES, FRIEND_REQUESTS, REACTIONS, MESSAGES, FORUM_POSTS, EVENTS, SYSTEM_MESSAGES)
}

/** The push token Discord knows, and the accounts registered with it by id, each with its auth token's hash. */
@Serializable data class RegisteredDevice(val token: String, val accounts: Map<String, Int>)

/**
 * Returns whether push may serve the accounts in [enabledIds]. One push token for several tells Discord that they share
 * a device, which the separate identities of accounts avoid (identity.ts). So several need the user's consent,
 * [linkedIds].
 */
fun pushAllowed(wanted: Boolean, enabledIds: Collection<String>, linkedIds: Set<String>): Boolean =
  wanted && (enabledIds.size <= 1 || linkedIds.containsAll(enabledIds))

/** App-private storage of per-account background notification settings and account configs. */
object NotificationPrefs {
  private const val FILE = "isocord.notifications"
  private const val ACCOUNTS = "accounts"
  private const val ACTIVE_ACCOUNT = "activeAccount"
  private val accountsSerializer = MapSerializer(String.serializer(), AccountConfig.serializer())

  private fun prefs(context: Context) = context.getSharedPreferences(FILE, Context.MODE_PRIVATE)

  private fun enabledKey(userId: String) = "account.$userId.enabled"

  private fun everyMessageKey(userId: String) = "account.$userId.everyMessage"

  private const val USES_PUSH = "usesPush"
  private const val LINKED_ACCOUNTS = "linkedAccounts"
  private const val REGISTERED_DEVICE = "registeredDevice"
  private const val FRIEND_NICKNAMES_IN_SERVERS = "friendNicknamesInServers"

  private fun kindKey(userId: String, kind: String) = "account.$userId.kind.$kind"

  /** "Get notifications outside of Discord." (SystemNotificationsSetting) for `userId`. Off by default. */
  fun enabled(context: Context, userId: String) = prefs(context).getBoolean(enabledKey(userId), false)

  fun setEnabled(context: Context, userId: String, value: Boolean) =
    prefs(context).edit().putBoolean(enabledKey(userId), value).apply()

  /** AndroidMessageNotificationsSetting, "Notify on every new message in conversations" for `userId`; off by default. */
  fun everyMessage(context: Context, userId: String) = prefs(context).getBoolean(everyMessageKey(userId), false)

  fun setEveryMessage(context: Context, userId: String, value: Boolean) =
    prefs(context).edit().putBoolean(everyMessageKey(userId), value).apply()

  /** Whether the user ever turned [enabled] on or off for `userId`. */
  fun enabledChosen(context: Context, userId: String) = prefs(context).contains(enabledKey(userId))

  /** "Push notifications": Discord's push serves the enabled accounts ([pushAllowed]), where the device has it. */
  fun usesPush(context: Context): Boolean {
    val linked = prefs(context).getStringSet(LINKED_ACCOUNTS, null).orEmpty()
    val enabledIds = enabledAccounts(context).map { it.userId }
    return pushAllowed(prefs(context).getBoolean(USES_PUSH, true), enabledIds, linked) && pushAvailable(context)
  }

  /** On, the accounts enabled now may be linked to each other from here on. JS warns before. */
  fun setUsesPush(context: Context, value: Boolean) {
    val linked = if (value) enabledAccounts(context).mapTo(HashSet()) { it.userId } else emptySet()
    prefs(context).edit().putBoolean(USES_PUSH, value).putStringSet(LINKED_ACCOUNTS, linked).apply()
  }

  /** What Discord was last told, null when nothing is registered. */
  fun registeredDevice(context: Context): RegisteredDevice? =
    prefs(context).getString(REGISTERED_DEVICE, null)?.let { decodeOrNull(RegisteredDevice.serializer(), it) }

  fun setRegisteredDevice(context: Context, device: RegisteredDevice?) {
    val editor = prefs(context).edit()
    if (device == null) editor.remove(REGISTERED_DEVICE)
    else editor.putString(REGISTERED_DEVICE, AppJson.encodeToString(RegisteredDevice.serializer(), device))
    editor.apply()
  }

  /** "Show friend nicknames in servers" (Settings, Chat), for every account. Off by default. */
  fun friendNicknamesInServers(context: Context) = prefs(context).getBoolean(FRIEND_NICKNAMES_IN_SERVERS, false)

  fun setFriendNicknamesInServers(context: Context, value: Boolean) =
    prefs(context).edit().putBoolean(FRIEND_NICKNAMES_IN_SERVERS, value).apply()

  /** On unless turned off for `userId`. */
  fun kindEnabled(context: Context, userId: String, kind: String) =
    prefs(context).getBoolean(kindKey(userId, kind), true)

  fun setKindEnabled(context: Context, userId: String, kind: String, value: Boolean) =
    prefs(context).edit().putBoolean(kindKey(userId, kind), value).apply()

  private fun accountMap(context: Context): Map<String, AccountConfig> =
    prefs(context).getString(ACCOUNTS, null)?.let { decodeOrNull(accountsSerializer, it) } ?: emptyMap()

  fun account(context: Context, userId: String): AccountConfig? = accountMap(context)[userId]

  fun accounts(context: Context): List<AccountConfig> = accountMap(context).values.toList()

  fun enabledAccounts(context: Context): List<AccountConfig> = accounts(context).filter { enabled(context, it.userId) }

  /** The enabled accounts that Discord's push serves: all of them, or none. */
  fun pushAccounts(context: Context) = if (usesPush(context)) enabledAccounts(context) else emptyList()

  /** The enabled accounts that need a background connection of their own. */
  fun gatewayAccounts(context: Context) = if (usesPush(context)) emptyList() else enabledAccounts(context)

  fun activeUserId(context: Context): String? = prefs(context).getString(ACTIVE_ACCOUNT, null)

  fun setActiveUserId(context: Context, userId: String?) {
    val editor = prefs(context).edit()
    if (userId == null) editor.remove(ACTIVE_ACCOUNT) else editor.putString(ACTIVE_ACCOUNT, userId)
    editor.apply()
  }

  @Synchronized
  fun upsertAccount(context: Context, account: AccountConfig) {
    val updated = accountMap(context).toMutableMap()
    updated[account.userId] = account
    prefs(context).edit().putString(ACCOUNTS, AppJson.encodeToString(accountsSerializer, updated)).apply()
  }

  @Synchronized
  fun removeAccount(context: Context, userId: String) {
    val updated = accountMap(context).toMutableMap()
    updated.remove(userId)
    val editor = prefs(context).edit()
    if (updated.isEmpty()) editor.remove(ACCOUNTS)
    else editor.putString(ACCOUNTS, AppJson.encodeToString(accountsSerializer, updated))
    if (activeUserId(context) == userId) editor.remove(ACTIVE_ACCOUNT)
    editor.remove(enabledKey(userId)).remove(everyMessageKey(userId))
    for (kind in NotificationKind.ALL) editor.remove(kindKey(userId, kind))
    editor.apply()
  }

  @Synchronized
  fun clearAccounts(context: Context) {
    val editor = prefs(context).edit().remove(ACCOUNTS).remove(ACTIVE_ACCOUNT).remove(LINKED_ACCOUNTS)
    for (key in prefs(context).all.keys) {
      if (key.startsWith("account.")) editor.remove(key)
    }
    editor.apply()
  }
}
