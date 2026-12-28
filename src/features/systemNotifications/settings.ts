// biome-ignore lint/correctness/useReactNativePlatformComponents: Isocord only runs on Android.
import { AppState, Linking, PermissionsAndroid, Platform } from 'react-native'
import { accountsStore } from '../../core/accounts'
import { logger } from '../../core/log'
import {
    showAlert,
    showConfirmModal,
} from '../../design/components/modals/showAlert'
import { t } from '../../i18n'
import native from '../../native/IsocordNotifications'
import { configureAccount } from './configure'
import {
    accountNotificationPrefs,
    enabledAccountCount,
    enabledGatewayCount,
    MAX_NOTIFICATION_GATEWAYS,
    readAccountNotificationPrefs,
    syncNotificationPrefsForAccounts,
    systemNotificationsStore,
} from './prefs'
import type { PermissionStatus } from 'react-native'

const log = logger('SystemNotifications')

/** Asks for the notification permission, which Android has since 13. */
async function requestPermission(): Promise<PermissionStatus> {
    if (Platform.OS !== 'android' || Platform.Version < 33)
        return PermissionsAndroid.RESULTS.GRANTED
    return PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    )
}

/**
 * SystemNotificationsSetting's `_handleEnableSystemNotification`: turning it on asks for the notification permission
 * first, and opens the app's settings when it was refused for good. Without push, enforces the JS-side cap of
 * `MAX_NOTIFICATION_GATEWAYS` concurrent connections.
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
        const permission = await requestPermission()
        if (permission !== PermissionsAndroid.RESULTS.GRANTED) {
            if (permission === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN)
                void Linking.openSettings()
            return false
        }
    }
    saveEnabled(userId, enabled)
    if (enabled) keepConnectionAlive()
    return true
}

function saveEnabled(userId: string, enabled: boolean): void {
    if (enabled) {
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
            // Another account can end push (`setUsesPush` in the native spec).
            usesPush: native.usesPush(),
            byAccount: {
                ...prev.byAccount,
                [userId]: { ...prevAccount, enabled },
            },
        }
    })
}

/** The only account on the phone, whose notifications were never turned on or off. */
const isUntouched = (userId: string) =>
    accountsStore.getState().accounts.length === 1 &&
    !native.isEnabledChosen(userId)

/**
 * Turns notifications on where push works, asking for the permission once. A refusal is saved as off. Only for a
 * single account, as push links several.
 */
export async function enableByDefault(userId: string): Promise<void> {
    if (!isUntouched(userId) || !(await native.canReceivePush())) return
    // The permission dialog needs the app in front. The next READY tries again.
    if (!isUntouched(userId) || AppState.currentState !== 'active') return
    try {
        const permission = await requestPermission()
        saveEnabled(userId, permission === PermissionsAndroid.RESULTS.GRANTED)
    } catch (error) {
        log.warn('Notification permission request failed', error)
    }
}

/** Asks to be left out of battery optimisation, without which the system cuts a background connection. */
function keepConnectionAlive(): void {
    if (
        enabledGatewayCount(systemNotificationsStore.getState()) > 0 &&
        !native.isIgnoringBatteryOptimizations()
    )
        native.requestIgnoreBatteryOptimizations()
}

/** "Push notifications". Turning it on for several accounts links them on Discord's side, so it asks first. */
export function setUsesPush(usesPush: boolean): void {
    const save = () => {
        native.setUsesPush(usesPush)
        systemNotificationsStore.setState({ usesPush: native.usesPush() })
        keepConnectionAlive()
    }
    if (
        !usesPush ||
        enabledAccountCount(systemNotificationsStore.getState()) <= 1
    ) {
        save()
        return
    }
    showConfirmModal({
        key: 'push-links-accounts',
        title: t('settings.pushNotifications.linkTitle'),
        content: t('settings.pushNotifications.linkBody'),
        confirmText: t('settings.pushNotifications.linkConfirm'),
        onConfirm: save,
    })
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
