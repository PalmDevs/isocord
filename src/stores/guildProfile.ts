import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../core/api/paths'
import { ApiError } from '../core/api/rest'
import { logger } from '../core/log'
import { defineStore } from '../core/session'
import type { GuildProfile } from '../core/discord/guildProfile'
import type { Session } from '../core/session'

const log = logger('GuildProfile')

/** GuildProfileActionCreators.getGuildProfile: a profile held this long is shown without asking again. */
const PROFILE_FRESH_MS = 60_000

/** GuildProfileStore's state of one server's profile. */
export interface GuildProfileEntry {
    profile?: GuildProfile
    fetching: boolean
    /** When the profile was last fetched. */
    syncedAt?: number
    /** The JSON error code of the last failed fetch. */
    errorCode?: number
}

interface GuildProfilesState {
    /** By server id. Held for the session only. */
    profiles: Record<string, GuildProfileEntry>
}

export const guildProfilesStore = defineStore('guildProfiles', () =>
    createStore<GuildProfilesState>(() => ({ profiles: {} })),
)

function setEntry(
    session: Session,
    guildId: string,
    update: (held: GuildProfileEntry | undefined) => GuildProfileEntry,
) {
    session.get(guildProfilesStore).setState(state => ({
        profiles: {
            ...state.profiles,
            [guildId]: update(state.profiles[guildId]),
        },
    }))
}

/** GuildProfileStore handleInviteResolveOrCreate: holds the profile an invite carries. */
export function holdGuildProfile(
    session: Session,
    guildId: string,
    profile: GuildProfile,
): void {
    setEntry(session, guildId, held => ({
        ...held,
        profile,
        fetching: false,
        syncedAt: Date.now(),
    }))
}

/**
 * GuildProfileActionCreators.getGuildProfile: fetches a server's profile, unless one is on its way or one under a
 * minute old is held. `force` asks again anyway. A failure keeps the held profile and its error code.
 */
export async function fetchGuildProfile(
    session: Session,
    guildId: string,
    force = false,
): Promise<void> {
    const held = session.get(guildProfilesStore).getState().profiles[guildId]
    if (held?.fetching) return
    if (
        !force &&
        held?.profile &&
        held.syncedAt !== undefined &&
        Date.now() - held.syncedAt <= PROFILE_FRESH_MS
    )
        return
    setEntry(session, guildId, entry => ({ ...entry, fetching: true }))
    try {
        const profile = await session.rest.get<GuildProfile>(
            Endpoint.guildProfile(guildId),
        )
        setEntry(session, guildId, () => ({
            profile,
            fetching: false,
            syncedAt: Date.now(),
        }))
    } catch (error) {
        const errorCode = error instanceof ApiError ? error.code : undefined
        // A private profile (GUILD_PROFILE_INVALID_ACCESS) fails as expected.
        log.debug(`Fetching a server profile failed: ${errorCode}`)
        setEntry(session, guildId, entry => ({
            ...entry,
            fetching: false,
            errorCode,
        }))
    }
}

/** GuildProfileActionCreators.getGuildProfile: the visibility of the server's profile. */
export async function fetchGuildProfileVisibility(
    session: Session,
    guildId: string,
): Promise<number> {
    const profile = await session.rest.get<{ visibility: number }>(
        Endpoint.guildProfile(guildId),
    )
    return profile.visibility
}

/** GuildProfileActionCreators.setGuildProfileVisibility. */
export const setGuildProfileVisibility = (
    session: Session,
    guildId: string,
    visibility: number,
) =>
    session.rest.put(Endpoint.guildProfileVisibility(guildId), {
        body: { visibility },
    })
