import { useEffect, useRef } from 'react'
import { createStore } from 'zustand/vanilla'
import { useSession, useSessionStore } from '../core/react'
import { defineStore } from '../core/session'
import type { Session } from '../core/session'

/**
 * The last answers of requests that screens show, by key, in memory for the session: a screen opened again shows
 * them at once while it asks again, as the reference's stores keep e.g. GuildRoleMemberCountStore.
 */
interface RequestCacheState {
    entries: Record<string, unknown>
}

export const requestCacheStore = defineStore('requestCache', () =>
    createStore<RequestCacheState>(() => ({ entries: {} })),
)

/** Holds `value` under `key`, or what `update` makes of the held one. */
export function setCached<T>(
    session: Session,
    key: string,
    update: T | ((held: T | undefined) => T),
) {
    const store = session.get(requestCacheStore)
    const { entries } = store.getState()
    const value =
        typeof update === 'function'
            ? (update as (held: T | undefined) => T)(entries[key] as T)
            : update
    store.setState({ entries: { ...entries, [key]: value } })
}

/**
 * Returns the held answer under `key`, and asks `load` again each time `key` or `refresh` changes while
 * `enabled`. A failed load keeps the held answer and goes to `onError`. Undefined until the first answer.
 */
export function useCachedRequest<T>(
    key: string,
    load: () => Promise<T>,
    {
        enabled = true,
        refresh,
        onError,
    }: {
        enabled?: boolean
        refresh?: unknown
        onError?: (error: unknown) => void
    } = {},
): T | undefined {
    const session = useSession()
    const value = useSessionStore(
        requestCacheStore,
        state => state.entries[key],
    ) as T | undefined
    const latest = useRef({ load, onError })
    latest.current = { load, onError }
    // biome-ignore lint/correctness/useExhaustiveDependencies: `refresh` asks again on purpose.
    useEffect(() => {
        if (!enabled) return
        let cancelled = false
        latest.current.load().then(
            result => {
                if (!cancelled) setCached(session, key, result)
            },
            error => {
                if (!cancelled) latest.current.onError?.(error)
            },
        )
        return () => {
            cancelled = true
        }
    }, [session, key, enabled, refresh])
    return value
}
