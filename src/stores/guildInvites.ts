import { Endpoint } from '../core/api/paths'
import { useSession } from '../core/react'
import { useCachedRequest } from './requestCache'
import type { Session } from '../core/session'
import type { User } from './users'

/** An invite object of GET /guilds/:id/invites. */
export interface GuildInvite {
    code: string
    uses: number
    /** 0 is unlimited. */
    max_uses: number
    /** ISO date the invite ends, absent when it never expires. */
    expires_at?: string | null
    inviter?: User
    channel?: { id: string; name?: string | null; type?: number }
}

/** Lists the invites of a guild (GuildSettingsModalInstantInvites). Needs MANAGE_GUILD. */
export const fetchGuildInvites = (session: Session, guildId: string) =>
    session.rest.get<GuildInvite[]>(Endpoint.guildInvites(guildId))

/** Revokes an invite by its code. */
export const revokeInvite = (session: Session, code: string): Promise<void> =>
    session.rest.delete(Endpoint.invite(code))

/** The cache key of the server's invites. */
export const guildInvitesKey = (guildId: string | undefined) =>
    `guildInvites:${guildId}`

/** Returns the server's invites, held for the session and asked again on each mount and each `refresh`. */
export function useGuildInvites(
    guildId: string | undefined,
    {
        enabled = true,
        refresh,
        onError,
    }: {
        enabled?: boolean
        refresh?: unknown
        onError: (error: unknown) => void
    },
): GuildInvite[] | undefined {
    const session = useSession()
    return useCachedRequest(
        guildInvitesKey(guildId),
        () => fetchGuildInvites(session, guildId ?? ''),
        { enabled: enabled && guildId !== undefined, refresh, onError },
    )
}

/** Lists the invites of a channel (ChannelSettingsInstantInvites). Needs MANAGE_CHANNELS there. */
export const fetchChannelInvites = (session: Session, channelId: string) =>
    session.rest.get<GuildInvite[]>(Endpoint.channelInvites(channelId))

/** The cache key of a channel's invites. */
export const channelInvitesKey = (channelId: string) =>
    `channelInvites:${channelId}`

/** Returns a channel's invites, held for the session and asked again on each mount and each `refresh`. */
export function useChannelInvites(
    channelId: string,
    {
        enabled = true,
        refresh,
        onError,
    }: {
        enabled?: boolean
        refresh?: unknown
        onError: (error: unknown) => void
    },
): GuildInvite[] | undefined {
    const session = useSession()
    return useCachedRequest(
        channelInvitesKey(channelId),
        () => fetchChannelInvites(session, channelId),
        { enabled, refresh, onError },
    )
}
