import { accountsStore } from '../../core/accounts'
import native from '../../native/IsocordNotifications'
import { forwardAlerts } from './alerts'
import { configure, configureAccount } from './configure'
import { forward } from './forward'
import {
    accountNotificationPrefs,
    syncNotificationPrefsForAccounts,
    systemNotificationsStore,
} from './prefs'
import { enableByDefault } from './settings'
import type { Feature } from '../../core/feature'

/**
 * System notifications: in the background from Discord's push or per-account gateway sessions of their own, in front
 * from what the active app session forwards (forward.ts). Messages are forwarded by the in-app notifications, which follow the same
 * decision.
 */
export const systemNotificationsFeature: Feature = {
    name: 'systemNotifications',
    setup: session => {
        const { accounts } = accountsStore.getState()
        syncNotificationPrefsForAccounts(accounts)
        for (const account of accounts) {
            if (account.id !== session.userId) configureAccount(account)
        }
        configure(session)
        native.setActiveAccount(session.userId)
        const { gateway } = session
        // Closed in the background, where push or the service's session takes over.
        const pause = () => {
            gateway.pauseInBackground = accountNotificationPrefs(
                systemNotificationsStore.getState(),
                session.userId,
            ).enabled
        }
        pause()
        const cleanups = [
            systemNotificationsStore.subscribe(pause),
            // READY brings the account's language (LocaleStore), which the REST headers carry.
            gateway.dispatch.on('ISOCORD_READY_COMPLETE', () => {
                configure(session)
                void enableByDefault(session.userId)
            }),
            gateway.dispatch.on('READY', () => configure(session)),
            // Read here or anywhere else: the notification drops what is read, the service's session being paused.
            gateway.dispatch.on('MESSAGE_ACK', ack => {
                if (
                    accountNotificationPrefs(
                        systemNotificationsStore.getState(),
                        session.userId,
                    ).enabled
                )
                    native.ack(session.userId, ack.channel_id, ack.message_id)
            }),
            // Ends the app session's replay window (Handover.kt). READY does too, forwarded by the alerts.
            gateway.dispatch.on('RESUMED', () =>
                forward(session, 'RESUMED', {}, {}),
            ),
            forwardAlerts(session),
        ]
        return () => {
            for (const cleanup of cleanups) cleanup()
        }
    },
}
