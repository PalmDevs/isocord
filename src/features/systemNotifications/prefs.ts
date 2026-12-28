import { createStore } from 'zustand/vanilla'
import { accountsStore } from '../../core/accounts'
import { notificationKind } from '../../native/IsocordConstants'
import native from '../../native/IsocordNotifications'
import type { Account } from '../../core/accounts'

/** One of `notificationKind`, the kinds under "Notify me about". */
export type NotificationKind = string

export const NOTIFICATION_GATEWAY_WARNING_THRESHOLD = 3
export const MAX_NOTIFICATION_GATEWAYS = 5

/** Whether this device can receive Discord's push. Google Play Services come and go only with a system change. */
export const pushAvailable = native.isPushAvailable()

export interface AccountNotificationPrefs {
    enabled: boolean
    everyMessage: boolean
    kinds: Record<NotificationKind, boolean>
}

export interface SystemNotificationsState {
    /** Discord's push serves the accounts with notifications on, else a background connection does for each. */
    usesPush: boolean
    byAccount: Record<string, AccountNotificationPrefs>
}

const DEFAULT_KINDS = Object.fromEntries(
    Object.values(notificationKind).map(kind => [kind, true]),
) as Record<NotificationKind, boolean>

const DEFAULT_ACCOUNT_PREFS: AccountNotificationPrefs = {
    enabled: false,
    everyMessage: false,
    kinds: DEFAULT_KINDS,
}

export function readAccountNotificationPrefs(
    userId: string,
): AccountNotificationPrefs {
    return {
        enabled: native.isEnabled(userId),
        everyMessage: native.notifyEveryMessage(userId),
        kinds: Object.fromEntries(
            Object.values(notificationKind).map(kind => [
                kind,
                native.kindEnabled(userId, kind),
            ]),
        ) as Record<NotificationKind, boolean>,
    }
}

/** The per-account system notification settings, kept natively so the service can read them without JS. */
export const systemNotificationsStore = createStore<SystemNotificationsState>(
    () => ({
        usesPush: native.usesPush(),
        byAccount: Object.fromEntries(
            accountsStore
                .getState()
                .accounts.map(account => [
                    account.id,
                    readAccountNotificationPrefs(account.id),
                ]),
        ),
    }),
)

export function accountNotificationPrefs(
    state: SystemNotificationsState,
    userId: string,
): AccountNotificationPrefs {
    return state.byAccount[userId] ?? DEFAULT_ACCOUNT_PREFS
}

/** The accounts with notifications on. */
export function enabledAccountCount(state: SystemNotificationsState): number {
    return Object.values(state.byAccount).filter(prefs => prefs.enabled).length
}

/** The background connections open for notifications. Push needs none. */
export function enabledGatewayCount(state: SystemNotificationsState): number {
    return state.usesPush ? 0 : enabledAccountCount(state)
}

export function setNotificationKind(
    userId: string,
    kind: NotificationKind,
    enabled: boolean,
): void {
    native.setKindEnabled(userId, kind, enabled)
    systemNotificationsStore.setState(state => {
        const current =
            state.byAccount[userId] ?? readAccountNotificationPrefs(userId)
        return {
            byAccount: {
                ...state.byAccount,
                [userId]: {
                    ...current,
                    kinds: { ...current.kinds, [kind]: enabled },
                },
            },
        }
    })
}

export function syncNotificationPrefsForAccounts(accounts: Account[]): void {
    systemNotificationsStore.setState(state => {
        const next: Record<string, AccountNotificationPrefs> = {}
        for (const account of accounts) {
            next[account.id] =
                state.byAccount[account.id] ??
                readAccountNotificationPrefs(account.id)
        }
        return { byAccount: next, usesPush: native.usesPush() }
    })
}
