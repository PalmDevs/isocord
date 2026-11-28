// biome-ignore lint/correctness/useReactNativePlatformComponents: Isocord only runs on Android.
import { Linking, PermissionsAndroid, Platform } from 'react-native'
import { accountsStore } from '../../core/accounts'
import { showAlert } from '../../design/components/modals/showAlert'
import { t } from '../../i18n'
import native from '../../native/IsocordNotifications'
import { configureAccount } from './configure'
import {
    accountNotificationPrefs,
    enabledGatewayCount,
    MAX_NOTIFICATION_GATEWAYS,
    readAccountNotificationPrefs,
    syncNotificationPrefsForAccounts,
    systemNotificationsStore,
} from './prefs'

/**
 * SystemNotificationsSetting's `_handleEnableSystemNotification`: turning it on asks for the notification permission
 * first, and opens the app's settings when it was refused for good. Then, unlike the reference (which needs no
 * connection of its own), it asks to be left out of battery optimisation, without which the system cuts the
 * connection. Enforces the JS-side cap of `MAX_NOTIFICATION_GATEWAYS` concurrent connections.
 */
export async function setSystemNotifications(
    userId: string,
    enabled: boolean,
): Promise<boolean> {
    const state = systemNotificationsStore.getState()
    const current = accountNotificationPrefs(state, userId)
    if (enabled) {
        if (
            !current.enabled &&
            enabledGatewayCount(state) >= MAX_NOTIFICATION_GATEWAYS
        ) {
            showAlert({
                key: 'notification-gateway-limit',
                title: t('settings.systemNotifications.limitTitle'),
                content: t('settings.systemNotifications.limitBody', {
                    maxConnections: MAX_NOTIFICATION_GATEWAYS,
                }),
            })
            return false
        }
        if (Platform.OS === 'android' && Platform.Version >= 33) {
            const result = await PermissionsAndroid.request(
                PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
            )
            if (result !== PermissionsAndroid.RESULTS.GRANTED) {
                if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)
                    void Linking.openSettings()
                return false
            }
        }
        const account = accountsStore
            .getState()
            .accounts.find(existing => existing.id === userId)
        if (account) configureAccount(account)
    }
    native.setEnabled(userId, enabled)
    systemNotificationsStore.setState(prev => {
        const prevAccount =
            prev.byAccount[userId] ?? readAccountNotificationPrefs(userId)
        return {
            byAccount: {
                ...prev.byAccount,
                [userId]: { ...prevAccount, enabled },
            },
        }
    })
    if (enabled && !native.isIgnoringBatteryOptimizations())
        native.requestIgnoreBatteryOptimizations()
    return true
}

export function setNotifyEveryMessage(
    userId: string,
    everyMessage: boolean,
): void {
    native.setNotifyEveryMessage(userId, everyMessage)
    systemNotificationsStore.setState(state => {
        const current =
            state.byAccount[userId] ?? readAccountNotificationPrefs(userId)
        return {
            byAccount: {
                ...state.byAccount,
                [userId]: { ...current, everyMessage },
            },
        }
    })
}

let knownIds = new Set(
    accountsStore.getState().accounts.map(account => account.id),
)

// Keep native configs and prefs in sync as accounts are added, switched or removed.
accountsStore.subscribe(state => {
    const nextIds = new Set(state.accounts.map(account => account.id))
    for (const id of knownIds) {
        if (!nextIds.has(id)) native.removeAccount(id)
    }
    for (const account of state.accounts) {
        if (!knownIds.has(account.id) && account.id !== state.currentId)
            configureAccount(account)
    }
    knownIds = nextIds
    syncNotificationPrefsForAccounts(state.accounts)
    if (state.currentId === null) native.setActiveAccount(undefined)
    if (state.accounts.length === 0) native.clearAccount()
})
