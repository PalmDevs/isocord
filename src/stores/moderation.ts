import { Endpoint } from '../core/api/paths'
import { usersStore } from './users'
import type { Session } from '../core/session'
import type { User } from './users'

const AUDIT_LOG_REASON = 'X-Audit-Log-Reason'

/** The `X-Audit-Log-Reason` header for a moderator action, when there is a reason. */
export const reasonHeaders = (reason?: string) =>
    reason ? { [AUDIT_LOG_REASON]: encodeURIComponent(reason) } : undefined

/** Removes a member from a guild. */
export const kickMember = (
    session: Session,
    guildId: string,
    userId: string,
    reason?: string,
): Promise<void> =>
    session.rest.delete(Endpoint.guildMember(guildId, userId), {
        headers: reasonHeaders(reason),
    })

/** Bans a user, deleting their messages of the last `deleteMessageSeconds`. */
export const banMember = (
    session: Session,
    guildId: string,
    userId: string,
    deleteMessageSeconds?: number,
    reason?: string,
): Promise<void> =>
    session.rest.put(Endpoint.guildBan(guildId, userId), {
        body: { delete_message_seconds: deleteMessageSeconds },
        headers: reasonHeaders(reason),
    })

/** Times a member out until an ISO timestamp, or lifts the timeout with null. */
export const timeoutMember = (
    session: Session,
    guildId: string,
    userId: string,
    untilIso: string | null,
): Promise<void> =>
    session.rest.patch(Endpoint.guildMember(guildId, userId), {
        body: { communication_disabled_until: untilIso },
    })

/** Bans asked for per page as the list scrolls. List Guild Bans takes up to 1000. */
export const BANS_PAGE_SIZE = 100
/** Search Guild Bans: the most results, and the longest query. */
export const BAN_SEARCH_LIMIT = 10
export const BAN_SEARCH_MAX_QUERY = 32

export interface GuildBan {
    reason: string | null
    user: User
}

/** Puts the banned users in the users store, for the rows that read it. */
function holdUsers(session: Session, bans: GuildBan[]) {
    session
        .get(usersStore)
        .getState()
        .upsert(bans.map(ban => ban.user))
    return bans
}

/** One page of a server's bans, after the user id `after` (fetchGuildBansBatch). */
export const fetchBans = async (
    session: Session,
    guildId: string,
    after?: string,
): Promise<GuildBan[]> =>
    holdUsers(
        session,
        await session.rest.get<GuildBan[]>(Endpoint.guildBans(guildId), {
            query: { limit: BANS_PAGE_SIZE, after },
        }),
    )

/** searchGuildBans: the bans whose user matches `query` by name, or by the ids in `userIds`. */
export const searchBans = async (
    session: Session,
    guildId: string,
    query: string,
    userIds: string[],
): Promise<GuildBan[]> =>
    holdUsers(
        session,
        await session.rest.get<GuildBan[]>(Endpoint.guildBansSearch(guildId), {
            query: {
                limit: BAN_SEARCH_LIMIT,
                ...(userIds.length
                    ? { user_ids: userIds }
                    : { query: query.slice(0, BAN_SEARCH_MAX_QUERY) }),
            },
        }),
    )

/** Lifts a ban. */
export const unbanMember = (
    session: Session,
    guildId: string,
    userId: string,
): Promise<void> => session.rest.delete(Endpoint.guildBan(guildId, userId))
