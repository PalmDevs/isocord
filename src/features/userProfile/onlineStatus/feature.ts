import { chosenStatus } from '../../../stores/selfPresence'
import { setOnlineStatus } from '../../../stores/settings/settingsActions'
import { UNSET_FIXED64 } from '../../../stores/settings/settingsProto'
import { settingsStore } from '../../../stores/settings/settingsStore'
import type { Feature } from '../../../core/feature'
import type { Session } from '../../../core/session'

/** The longest setTimeout delay. A longer one fires at once. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1

/**
 * CustomStatusManager.manageExpiringStatus: goes back to online when the status expires.
 * Waits for READY, so the save builds on the account's settings, not the cache.
 */
function manageExpiringStatus(session: Session): () => void {
    const store = session.get(settingsStore)
    let timer: ReturnType<typeof setTimeout> | undefined
    const schedule = () => {
        clearTimeout(timer)
        const { status, statusExpiresAtMs } = store.getState()
        const expires = Number(statusExpiresAtMs ?? UNSET_FIXED64)
        if (!expires || chosenStatus(status) === 'online') return
        const delay = Math.max(0, expires - Date.now())
        // A later expiry checks again at the longest delay.
        timer = setTimeout(
            delay > MAX_TIMEOUT_MS
                ? schedule
                : () => setOnlineStatus(session, 'online', UNSET_FIXED64),
            Math.min(delay, MAX_TIMEOUT_MS),
        )
    }
    const offReady = session.gateway.dispatch.on('READY', schedule)
    const unsubscribe = store.subscribe((state, previous) => {
        if (
            state.categories &&
            (state.status !== previous.status ||
                state.statusExpiresAtMs !== previous.statusExpiresAtMs)
        )
            schedule()
    })
    return () => {
        clearTimeout(timer)
        offReady()
        unsubscribe()
    }
}

/** The user's chosen online status and its expiry. */
export const onlineStatusFeature: Feature = {
    name: 'onlineStatus',
    setup: manageExpiringStatus,
}
