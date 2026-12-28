package me.palmdevs.isocord.notifications.gateway

import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.ConnectivityManager
import android.net.Network
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import java.util.concurrent.ConcurrentHashMap
import kotlinx.serialization.builtins.ListSerializer
import me.palmdevs.isocord.MainActivity
import me.palmdevs.isocord.R
import me.palmdevs.isocord.network.ChannelType
import me.palmdevs.isocord.network.ReadStateType
import me.palmdevs.isocord.notifications.Handover
import me.palmdevs.isocord.notifications.NotificationDelivery
import me.palmdevs.isocord.notifications.notify.AccountConfig
import me.palmdevs.isocord.notifications.notify.MessageNotifier
import me.palmdevs.isocord.notifications.notify.NotificationPrefs
import me.palmdevs.isocord.notifications.notify.NotificationState
import me.palmdevs.isocord.notifications.notify.SessionNotifier

private const val TAG = "IsocordGatewayService"

/**
 * Whether the app is in front (resumed, see [me.palmdevs.isocord.notifications.Handover] for returns). Only the active
 * account's foreground gateway runs in JS ([me.palmdevs.isocord.notifications.notify.AppSession]), so [GatewayService]
 * pauses only that account's background session and keeps any other enabled accounts live.
 */
object AppVisibility {
  /** The activity is resumed: the user sees the app. */
  @Volatile var visible = false
    private set
  /** In front, or in a call: the active account's own connection is the live one and serves its notifications. */
  @Volatile var appSessionLive = false
    private set
  /** The account currently open in the foreground JS session. */
  @Volatile var activeUserId: String? = null
    private set
  @Volatile var listener: ((appSessionLive: Boolean) -> Unit)? = null
  private var inCall = false

  @Synchronized
  fun set(foreground: Boolean) {
    visible = foreground
    update()
  }

  /** Keeps the app's connection during a call in the background: it owns the voice state. */
  @Synchronized
  fun setCall(active: Boolean) {
    inCall = active
    update()
  }

  @Synchronized
  fun setActiveUser(userId: String?) {
    val previous = activeUserId
    if (previous == userId) return
    if (previous != null && appSessionLive) Handover.forAccount(previous).left()
    activeUserId = userId
    if (userId != null) Handover.forAccount(userId).appSettled()
    listener?.invoke(appSessionLive)
  }

  /** Whether `userId`'s background gateway should pause because the app owns its active connection. */
  fun isPausedFor(userId: String): Boolean = appSessionLive && activeUserId == userId

  private fun update() {
    appSessionLive = visible || inCall
    listener?.invoke(appSessionLive)
  }
}

/**
 * Keeps background gateway sessions ([NotificationGateway]) open for every account with system notifications enabled,
 * while Discord's push is turned off or unavailable. Messages are filtered here ([NotificationState.shouldNotify]). Only the active account pauses in front so its foreground socket serves it.
 * A `remoteMessaging` foreground service: unlike `dataSync`, Android 15 sets no daily time limit.
 */
class GatewayService : Service() {
  private class AccountSession(
    @Volatile var account: AccountConfig,
    val state: NotificationState,
    val notifier: SessionNotifier,
    val gateway: NotificationGateway,
    @Volatile var connected: Boolean = false,
  )

  private val sessions = ConcurrentHashMap<String, AccountSession>()
  private val network =
    object : ConnectivityManager.NetworkCallback() {
      override fun onAvailable(network: Network) {
        sessions.values.forEach { it.gateway.networkAvailable() }
      }
    }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onCreate() {
    super.onCreate()
    getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(network)
    AppVisibility.listener = { _ ->
      sessions.values.forEach { it.gateway.setPaused(AppVisibility.isPausedFor(it.account.userId)) }
      updateStatusNotification()
    }
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (AppVisibility.activeUserId == null) {
      NotificationPrefs.activeUserId(this)?.let { AppVisibility.setActiveUser(it) }
    }
    val enabled = NotificationPrefs.gatewayAccounts(this)
    // A service started with startForegroundService must go to the foreground even if it stops right away.
    val channelSource = enabled.firstOrNull() ?: NotificationPrefs.accounts(this).firstOrNull()
    channelSource?.let { MessageNotifier.ensureChannels(this, it) }
    try {
      ServiceCompat.startForeground(
        this,
        STATUS_ID,
        statusNotification(enabled),
        // Before Android 14 there is no such type, and a service needs none.
        if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING else 0,
      )
    } catch (e: IllegalStateException) {
      // Android 12+ (ForegroundServiceStartNotAllowedException): restarted by the system (START_STICKY) while the
      // app is in the background and not exempt from battery optimisation. The app starts it again when opened.
      Log.w(TAG, "foreground start refused: ${e.javaClass.simpleName}")
      stopSelf()
      return START_NOT_STICKY
    }
    if (enabled.isEmpty()) {
      closeAll()
      stopSelf()
      return START_NOT_STICKY
    }

    val enabledIds = enabled.mapTo(HashSet()) { it.userId }
    for ((userId, session) in sessions.entries.toList()) {
      if (userId !in enabledIds) {
        sessions.remove(userId)
        session.gateway.close()
        MessageNotifier.cancelAccount(this, userId)
      }
    }

    for (next in enabled) {
      val current = sessions[next.userId]
      val paused = AppVisibility.isPausedFor(next.userId)
      if (current == null || current.account.token != next.token) {
        current?.gateway?.close()
        val state = NotificationState(next.userId)
        val notifier = SessionNotifier(this, next.userId, inApp = false)
        lateinit var session: AccountSession
        val listener =
          object : GatewayListener {
            override fun onConnected(connected: Boolean) {
              session.connected = connected
              updateStatusNotification()
            }

            override fun onDispatch(dispatch: GatewayDispatch) = onAccountDispatch(session, dispatch)

            override fun onAuthenticationFailed() {
              if (sessions.remove(next.userId, session)) {
                session.gateway.close()
                MessageNotifier.cancelAccount(this@GatewayService, next.userId)
                updateStatusNotification()
              }
              if (sessions.isEmpty()) stopSelf()
            }
          }
        val gateway = NotificationGateway(next, listener)
        session = AccountSession(next, state, notifier, gateway)
        sessions[next.userId] = session
        gateway.connect(paused = paused)
      } else {
        current.account = next
        current.gateway.setPaused(paused)
      }
    }
    updateStatusNotification()
    // Restarted by the system after it kills the process for memory.
    return START_STICKY
  }

  override fun onDestroy() {
    AppVisibility.listener = null
    getSystemService(ConnectivityManager::class.java).unregisterNetworkCallback(network)
    closeAll()
    super.onDestroy()
  }

  private fun closeAll() {
    for (session in sessions.values.toList()) session.gateway.close()
    sessions.clear()
  }

  private fun updateStatusNotification() {
    val accounts = sessions.values.map { it.account }
    if (accounts.isEmpty()) return
    val notification = statusNotification(accounts)
    try {
      NotificationManagerCompat.from(this).notify(STATUS_ID, notification)
    } catch (e: SecurityException) {
      Log.w(TAG, "status notification refused: ${e.javaClass.simpleName}")
    }
  }

  private fun onAccountDispatch(session: AccountSession, dispatch: GatewayDispatch) {
    val userId = session.account.userId
    val state = session.state
    when (dispatch.type) {
      "READY" -> {
        val ready = dispatch.decode(Ready.serializer())
        state.onReady(ready)
        state.self?.let { MessageNotifier.setSelf(userId, it.id, it.name) }
        // A new session missed the acks of the old one: what was read meanwhile goes now.
        MessageNotifier.reconcile(
          this,
          userId,
          ready.read_state?.entries.orEmpty()
            .filter { it.read_state_type == ReadStateType.CHANNEL }
            .mapNotNull { entry -> entry.lastMessageId()?.let { entry.id to it } }
            .toMap(),
        )
        subscribeForums(session)
      }
      "GUILD_CREATE" -> {
        val guild = dispatch.decode(RawGuild.serializer())
        state.onGuild(guild)
        if (guild.channels.orEmpty().any { it.type in ChannelType.FORUMS }) {
          session.gateway.subscribeThreads(listOf(guild.id))
        }
      }
      "GUILD_UPDATE" -> state.onGuild(dispatch.decode(RawGuild.serializer()))
      "GUILD_DELETE" -> dispatch.decode(RawGuild.serializer()).let { if (!it.unavailable) state.onGuildDelete(it.id) }
      "CHANNEL_CREATE" -> {
        val channel = dispatch.decode(RawChannel.serializer())
        state.onChannel(channel)
        if (channel.type in ChannelType.FORUMS && channel.guild_id != null) {
          session.gateway.subscribeThreads(listOf(channel.guild_id))
        }
      }
      "CHANNEL_UPDATE", "THREAD_UPDATE" -> state.onChannel(dispatch.decode(RawChannel.serializer()))
      "CHANNEL_DELETE", "THREAD_DELETE" -> state.onChannelDelete(dispatch.decode(ChannelRef.serializer()).id)
      "THREAD_LIST_SYNC" -> dispatch.decode(ThreadListSync.serializer()).let { sync -> sync.threads.forEach { state.onChannel(it, sync.guild_id) } }
      "GUILD_MEMBER_UPDATE" -> state.onMemberUpdate(dispatch.decode(MemberUpdate.serializer()))
      "GUILD_ROLE_CREATE", "GUILD_ROLE_UPDATE", "GUILD_ROLE_DELETE" -> state.onRole(dispatch.decode(RoleEvent.serializer()))
      "USER_GUILD_SETTINGS_UPDATE" -> state.onGuildSettings(dispatch.decode(RawGuildSettings.serializer()))
      "USER_SETTINGS_PROTO_UPDATE" -> state.onSettingsProto(dispatch.decode(SettingsProtoUpdate.serializer()))
      "SESSIONS_REPLACE" -> state.onSessions(dispatch.decode(ListSerializer(RawSession.serializer())))
      "GUILD_SCHEDULED_EVENT_USER_ADD", "GUILD_SCHEDULED_EVENT_USER_REMOVE" ->
        state.onEventUser(dispatch.decode(ScheduledEventUser.serializer()), dispatch.type == "GUILD_SCHEDULED_EVENT_USER_ADD")
      // Read on another device or in the app: its notification goes (handleMessageAck).
      "MESSAGE_ACK" -> dispatch.decode(MessageAck.serializer()).let { MessageNotifier.ack(this, userId, it.channel_id, it.message_id) }
      else -> session.notifier.onDispatch(dispatch, state, session.account)
    }
  }

  /**
   * Subscribes to `threads` for guilds with forum or media channels so THREAD_CREATE arrives.
   * Stands in for the reference's FORUM_THREAD_CREATED push (NotificationData).
   */
  private fun subscribeForums(session: AccountSession) {
    val guildIds =
      session.state.channels.values.mapNotNullTo(HashSet()) { channel ->
        channel.guildId?.takeIf { channel.type in ChannelType.FORUMS }
      }
    session.gateway.subscribeThreads(guildIds)
  }

  private fun statusNotification(accounts: List<AccountConfig>): android.app.Notification {
    val first = accounts.firstOrNull()
    val liveCount =
      accounts.count { account ->
        sessions[account.userId]?.connected == true || AppVisibility.isPausedFor(account.userId)
      }
    val title =
      when {
        first == null -> ""
        accounts.size == 1 -> first.string(if (liveCount == 1) "connected" else "connecting")
        liveCount == accounts.size -> "${first.string("connected")} ($liveCount/${accounts.size})"
        else -> "${first.string("connecting")} ($liveCount/${accounts.size})"
      }
    return NotificationCompat.Builder(this, MessageNotifier.CHANNEL_CONNECTION)
      .setSmallIcon(R.drawable.ic_notification)
      .setContentTitle(title)
      .setPriority(NotificationCompat.PRIORITY_MIN)
      .setOngoing(true)
      .setShowWhen(false)
      .setSilent(true)
      .setContentIntent(
        PendingIntent.getActivity(
          this,
          0,
          Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
          PendingIntent.FLAG_IMMUTABLE,
        )
      )
      .build()
  }

  companion object {
    private const val STATUS_ID = 1001

    /** Starts or stops the service to match the accounts that need it. */
    fun sync(context: Context) {
      val intent = Intent(context, GatewayService::class.java)
      if (NotificationPrefs.gatewayAccounts(context).isNotEmpty())
        try {
          ContextCompat.startForegroundService(context, intent)
        } catch (e: IllegalStateException) {
          // Android 12+ refuses it from the background (ForegroundServiceStartNotAllowedException), as when JS
          // reconfigures on a READY that arrives after the app left the screen. A running service keeps running.
          Log.w(TAG, "service start refused: ${e.javaClass.simpleName}")
        }
      else context.stopService(intent)
    }
  }
}

/** Brings the notifications back after a reboot or an app update. */
class BootReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED)
      NotificationDelivery.sync(context)
  }
}
