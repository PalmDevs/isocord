import { Endpoint } from '../core/api/paths'
import { ApiError } from '../core/api/rest'
import { DEFAULT_GUILD_TEMPLATE } from '../core/discord/guild'
import { logger } from '../core/log'
import { guildsStore } from './guilds'
import { usersStore } from './users'
import type { Session } from '../core/session'

const log = logger('GuildActions')

/** How long a new server's GUILD_CREATE may take. */
const GUILD_WAIT_MS = 10_000

export interface GuildPreview {
    id: string
    name: string
    icon: string | null
    description: string | null
    approximate_member_count?: number
    approximate_presence_count?: number
    features?: string[]
}

/** Fetches the public preview of a discoverable guild (GuildPopoutActionCreators.fetchGuildForPopout). */
export function fetchGuildPreview(
    session: Session,
    guildId: string,
): Promise<GuildPreview> {
    return session.rest.get<GuildPreview>(Endpoint.guildPreview(guildId))
}

/** createGuildFromTemplate with the default template (an account write). Returns the new server's id. */
export async function createGuild(
    session: Session,
    name: string,
    icon: string | null,
): Promise<string> {
    const { id } = await session.rest.post<{ id: string }>(Endpoint.guilds, {
        body: {
            name,
            icon,
            channels: [],
            system_channel_id: null,
            guild_template_code: DEFAULT_GUILD_TEMPLATE,
        },
    })
    return id
}

/** waitForGuild: resolves once the server is held, false when it never came. */
export function waitForGuild(
    session: Session,
    guildId: string,
): Promise<boolean> {
    const store = session.get(guildsStore)
    if (store.getState().guilds[guildId]) return Promise.resolve(true)
    return new Promise(resolve => {
        const finish = (held: boolean) => {
            clearTimeout(timer)
            off()
            resolve(held)
        }
        const timer = setTimeout(() => finish(false), GUILD_WAIT_MS)
        const off = store.subscribe(({ guilds }) => {
            if (guilds[guildId]) finish(true)
        })
    })
}

/** What `PUT /guilds/{id}/members/@me` returns. */
interface JoinedGuild {
    /** The user must pass the server's membership screening. */
    show_verification_form?: boolean
}

/**
 * GuildActionCreators.joinGuild (an account write): joins a server, or with `lurker` only previews it. The
 * gateway's GUILD_CREATE or GUILD_MEMBER_ADD brings the result to the store.
 */
export function joinGuild(
    session: Session,
    guildId: string,
    lurker = false,
): Promise<JoinedGuild> {
    return session.rest.put<JoinedGuild>(Endpoint.myGuildMember(guildId), {
        query: {
            lurker,
            session_id: lurker
                ? (session.gateway.currentSessionId ?? undefined)
                : undefined,
        },
        body: {},
    })
}

/** lurkGuildFromRoute: previews a server, and resolves once it is held. False when it never came. */
export async function lurkGuild(
    session: Session,
    guildId: string,
): Promise<boolean> {
    if (session.get(guildsStore).getState().guilds[guildId]) return true
    const joined = await joinGuild(session, guildId, true)
    // A server with membership screening sends nothing until its rules are accepted.
    return joined.show_verification_form !== true
        ? waitForGuild(session, guildId)
        : false
}

/**
 * Ours: a preview ends with its gateway session, and the reference lets it go. Previews again each held server READY
 * left out (`memberIds` are READY's), so it stays until left. One the server refuses is dropped.
 */
export function restoreLurkedGuilds(
    session: Session,
    memberIds: readonly string[],
): void {
    const members = new Set(memberIds)
    const { guilds } = session.get(guildsStore).getState()
    for (const guild of Object.values(guilds)) {
        if (!guild.lurking || members.has(guild.id)) continue
        joinGuild(session, guild.id, true).catch(error => {
            log.warn('Could not preview a server again', error)
            // No answer (no network) keeps it for the next READY.
            if (error instanceof ApiError)
                session.gateway.dispatch.emit('GUILD_DELETE', { id: guild.id })
        })
    }
}

/**
 * Leaves a server (`DELETE /users/@me/guilds/{id}`), or stops previewing it (LurkerActionCreators.stopLurking). The
 * gateway's GUILD_DELETE removes a left server from the store.
 */
export async function leaveGuild(
    session: Session,
    guildId: string,
): Promise<void> {
    const lurking =
        session.get(guildsStore).getState().guilds[guildId]?.lurking === true
    await session.rest.delete(Endpoint.myGuild(guildId), {
        body: { lurking },
    })
    // A stopped preview may get no GUILD_DELETE; without one it would be previewed again at the next READY.
    if (lurking) session.gateway.dispatch.emit('GUILD_DELETE', { id: guildId })
}

/** Adopts or clears a server tag (`PUT /users/@me/clan`). */
export async function setMyGuildTag(
    session: Session,
    guildId: string,
    enabled: boolean,
): Promise<void> {
    try {
        const user = await session.rest.put<Record<string, unknown>>(
            Endpoint.myClan,
            {
                body: {
                    identity_guild_id: enabled ? guildId : null,
                    identity_enabled: enabled,
                },
            },
        )
        const current = session.get(usersStore).getState().users[session.userId]
        if (current) {
            session
                .get(usersStore)
                .getState()
                .upsert([{ ...current, ...(user as Partial<typeof current>) }])
        }
    } catch (error) {
        log.warn('Could not update server tag', error)
        throw error
    }
}

/** The snake_case fields of a server settings save (GuildSettingsActionCreators.saveGuild). Images are data URIs. */
export interface GuildEdit {
    name?: string
    description?: string | null
    icon?: string | null
    banner?: string | null
    splash?: string | null
    discovery_splash?: string | null
    features?: string[]
    preferred_locale?: string
    afk_channel_id?: string | null
    afk_timeout?: number
    system_channel_id?: string | null
    system_channel_flags?: number
    verification_level?: number
    default_message_notifications?: number
    explicit_content_filter?: number
    /** The owner's age restriction (ownerConfiguredContentLevel), a `GuildNsfwLevel`. */
    owner_configured_content_level?: number
    rules_channel_id?: string | null
    public_updates_channel_id?: string | null
    safety_alerts_channel_id?: string | null
    premium_progress_bar_enabled?: boolean
}

/** saveGuild: PATCHes the changed settings. The gateway's GUILD_UPDATE brings the result to the store. */
export async function updateGuild(
    session: Session,
    guildId: string,
    edit: GuildEdit,
): Promise<void> {
    await session.rest.patch(Endpoint.guild(guildId), { body: edit })
}

/** GuildSettingsActionCreators.deleteGuild. The gateway's GUILD_DELETE removes it from the store. */
export async function deleteGuild(
    session: Session,
    guildId: string,
): Promise<void> {
    await session.rest.post(Endpoint.guildDelete(guildId))
}

/** GuildSettingsActionCreators.updateMFALevel: whether moderators need two-factor auth. Owner only. */
export const setGuildMfaLevel = (
    session: Session,
    guildId: string,
    level: number,
) =>
    session.rest.post<{ level: number }>(Endpoint.guildMfa(guildId), {
        body: { level },
    })

const HOUR_MS = 60 * 60 * 1000

/**
 * setGuildIncidentActions: pauses the server's invites and DMs for `hours`, or resumes them. The gateway's
 * GUILD_UPDATE brings the new `incidents_data`.
 */
export function setGuildIncidentActions(
    session: Session,
    guildId: string,
    {
        pauseInvites,
        pauseDms,
        hours,
    }: { pauseInvites: boolean; pauseDms: boolean; hours: number },
): Promise<unknown> {
    const paused = pauseInvites || pauseDms
    const until = paused
        ? new Date(Date.now() + hours * HOUR_MS).toISOString()
        : null
    return session.rest.put(Endpoint.guildIncidentActions(guildId), {
        body: {
            invites_disabled_until: pauseInvites ? until : null,
            dms_disabled_until: pauseDms ? until : null,
            lockdown_duration_hours: paused ? hours : null,
        },
    })
}
