import { Endpoint } from '../core/api/paths'
import { INDEX_NOT_READY_CODE } from '../core/discord/memberSearch'
import { membersStore, toMember } from './members'
import { reasonHeaders } from './moderation'
import { usersStore } from './users'
import type { Session } from '../core/session'
import type { RawMember } from './members'

/** A query on one field: any of, all of, or a range of values. */
export interface FieldQuery {
    or_query?: (string | number)[]
    and_query?: (string | number)[]
    range?: { gte?: string | number; lte?: string | number }
}

/** The safety signals a member may carry. */
export interface SafetySignalsQuery {
    unusual_dm_activity_until?: FieldQuery
    communication_disabled_until?: FieldQuery
    unusual_account_activity?: boolean
    automod_quarantined_username?: boolean
}

/** The member filter object of members-search. */
export interface MemberQuery {
    user_id?: FieldQuery
    usernames?: FieldQuery
    role_ids?: FieldQuery
    guild_joined_at?: FieldQuery
    safety_signals?: SafetySignalsQuery
    join_source_type?: FieldQuery
    source_invite_code?: FieldQuery
}

/** The member pagination filter: the last member of the page before. */
export interface MemberCursor {
    user_id: string
    guild_joined_at: number
}

export interface MemberSearchBody {
    limit: number
    sort: number
    or_query?: MemberQuery
    and_query?: MemberQuery
    after?: MemberCursor
}

/** A supplemental guild member of the search: the member and how they joined. */
export interface SearchedMember {
    member: RawMember & { joined_at: string }
    join_source_type?: number | null
    source_invite_code?: string | null
    inviter_id?: string | null
}

interface SearchResponse {
    members?: SearchedMember[]
    total_result_count?: number
    code?: number
    retry_after?: number
}

/** A page of results, or how long to wait while the server indexes the guild's members. */
export type SearchResult =
    | { members: SearchedMember[]; total: number }
    | { retryAfter: number }

/**
 * GuildMemberSafetyPageStore's search: one page of members-search. The members and their users go to the stores.
 * A 202 means the index isn't ready.
 */
export async function searchMembers(
    session: Session,
    guildId: string,
    body: MemberSearchBody,
): Promise<SearchResult> {
    const response = await session.rest.post<SearchResponse>(
        Endpoint.guildMembersSearch(guildId),
        { body },
    )
    if (response.code === INDEX_NOT_READY_CODE)
        return { retryAfter: response.retry_after ?? 0 }
    const members = response.members ?? []
    session
        .get(usersStore)
        .getState()
        .upsert(members.map(({ member }) => member.user))
    session
        .get(membersStore)
        .getState()
        .put(
            guildId,
            members.flatMap(({ member }) =>
                member.user ? [[member.user.id, toMember(member)]] : [],
            ),
        )
    return { members, total: response.total_result_count ?? members.length }
}

/** BulkBanStore's ban: bans users at once. Returns the ids that failed. */
export async function bulkBan(
    session: Session,
    guildId: string,
    userIds: string[],
    deleteMessageSeconds: number,
    reason?: string,
): Promise<string[]> {
    const result = await session.rest.post<{ failed_users?: string[] }>(
        Endpoint.guildBulkBan(guildId),
        {
            body: {
                user_ids: userIds,
                delete_message_seconds: deleteMessageSeconds,
            },
            headers: reasonHeaders(reason),
        },
    )
    return result.failed_users ?? []
}

/** Gives a member a role. */
export const addMemberRole = (
    session: Session,
    guildId: string,
    userId: string,
    roleId: string,
): Promise<void> =>
    session.rest.put(Endpoint.guildMemberRole(guildId, userId, roleId))

/** Takes a role from a member. */
export const removeMemberRole = (
    session: Session,
    guildId: string,
    userId: string,
    roleId: string,
): Promise<void> =>
    session.rest.delete(Endpoint.guildMemberRole(guildId, userId, roleId))

/** How many members prune would kick: those not seen in `days` days and without roles. */
export const fetchPruneCount = async (
    session: Session,
    guildId: string,
    days: number,
) =>
    (
        await session.rest.get<{ pruned: number }>(
            Endpoint.guildPrune(guildId),
            { query: { days } },
        )
    ).pruned

/** PruneGuildModalActionCreators.prune. Doesn't wait for the count, as advised for large servers. */
export const pruneMembers = (
    session: Session,
    guildId: string,
    days: number,
): Promise<unknown> =>
    session.rest.post(Endpoint.guildPrune(guildId), {
        body: { days, compute_prune_count: false },
    })
