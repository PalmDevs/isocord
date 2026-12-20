import type { HybridObject } from 'react-native-nitro-modules'

/**
 * System notifications from background gateway sessions (notifications/GatewayService.kt). Discord's push
 * notifications only reach the official app, so a foreground service keeps gateway connections of its own.
 */
export interface IsocordNotifications
    extends HybridObject<{ android: 'kotlin' }> {
    /**
     * Registers or updates an account as JSON of `AccountConfig` (NotificationPrefs.kt): userId, username, token,
     * IDENTIFY properties, account headers and the notifications' translated text. Saved, so the service can start
     * without JS after a reboot.
     */
    configure(account: string): void
    /** Sets which account is open in the foreground JS session, or undefined when logged out. */
    setActiveAccount(userId: string | undefined): void
    /** Removes one logged-out account's config, prefs, gateway connection and notifications. */
    removeAccount(userId: string): void
    /** No account is logged in: the service stops and every notification goes. */
    clearAccount(): void
    /**
     * A dispatch the app's session hears in front (AppSession.kt). `event` is its `d` and `dispatchContext` what the
     * stores know around it (`DispatchContext`, whose guild and settings JS leaves out once native holds them), both as
     * JSON. The background session's rules decide it and post what it notifies, on channels that sound but don't pop up.
     * Resolves whether a MESSAGE_CREATE notifies, even with system notifications off: the in-app notifications follow it.
     */
    dispatch(
        userId: string,
        type: string,
        event: string,
        dispatchContext: string,
    ): Promise<boolean>
    /** A channel read up to a message (MESSAGE_ACK) for `userId`: its notification drops what is read. */
    ack(userId: string, channelId: string, messageId: string): void
    /** "Notify me about": one kind of notification for `userId` (NotificationKind in NotificationPrefs.kt), on unless turned off. */
    kindEnabled(userId: string, kind: string): boolean
    setKindEnabled(userId: string, kind: string, enabled: boolean): void
    /** "Get notifications outside of Discord." for `userId`, off by default. */
    isEnabled(userId: string): boolean
    setEnabled(userId: string, enabled: boolean): void
    /** "Notify on every new message in conversations" for `userId`, off by default. */
    notifyEveryMessage(userId: string): boolean
    setNotifyEveryMessage(userId: string, enabled: boolean): void
    /** "Show friend nicknames in servers" (Settings, Chat), for every account. Off by default. Notifications follow it. */
    friendNicknamesInServers(): boolean
    setFriendNicknamesInServers(enabled: boolean): void
    isIgnoringBatteryOptimizations(): boolean
    /** Asks the system to let the app run unrestricted in the background (ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS). */
    requestIgnoreBatteryOptimizations(): void
}
