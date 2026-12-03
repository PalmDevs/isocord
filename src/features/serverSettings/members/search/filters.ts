import {
    MAX_QUERY_VALUES,
    MemberSearchSort,
} from '../../../../core/discord/memberSearch'
import {
    isSnowflake,
    snowflakeFromTimestamp,
} from '../../../../core/discord/snowflake'
import type {
    MemberCursor,
    MemberQuery,
    MemberSearchBody,
    SafetySignalsQuery,
} from '../../../../stores/memberSearch'

/** Members asked for per page. */
export const PAGE_SIZE = 50

const DAY_MS = 86_400_000

/** Whether a filter of several values needs any or all of them. */
export const MatchMode = { ANY: 'any', ALL: 'all' } as const
export type MatchModeValue = (typeof MatchMode)[keyof typeof MatchMode]

/** The safety signals the Signals filter offers. */
export const Signal = {
    UNUSUAL_DMS: 'unusual_dms',
    TIMED_OUT: 'timed_out',
    UNUSUAL_ACCOUNT: 'unusual_account',
    QUARANTINED: 'quarantined',
} as const
export type SignalValue = (typeof Signal)[keyof typeof Signal]

/** Days picked for a date filter, each the start of the day in ms. As message search, both ends are exclusive. */
export interface DayRange {
    after?: number
    before?: number
}

/** An invite code, or another way to join (JoinSourceType). */
export type JoinMethod = { code: string } | { source: number }

/** Every filter of the members page. */
export interface MemberFilters {
    text: string
    sort: number
    memberSince: DayRange
    joinedDiscord: DayRange
    joinMethod?: JoinMethod
    roles: string[]
    rolesMatch: MatchModeValue
    signals: SignalValue[]
    signalsMatch: MatchModeValue
}

export const EMPTY_FILTERS: MemberFilters = {
    text: '',
    sort: MemberSearchSort.JOINED_AT_DESC,
    memberSince: {},
    joinedDiscord: {},
    roles: [],
    rolesMatch: MatchMode.ALL,
    signals: [],
    signalsMatch: MatchMode.ANY,
}

/** GuildMemberSafetySearchUtils.splitQuery: comma-separated names and ids, as [names, ids]. */
export function splitQuery(text: string): [string[], string[]] {
    const parts = text
        .split(',')
        .map(part => part.trim())
        .filter(Boolean)
    return [
        parts.filter(part => !isSnowflake(part)).slice(0, MAX_QUERY_VALUES),
        parts.filter(isSnowflake).slice(0, MAX_QUERY_VALUES),
    ]
}

/** The inclusive ms bounds of a day range: after the end of `after`'s day, before the start of `before`'s. */
const rangeOf = ({ after, before }: DayRange) =>
    after === undefined && before === undefined
        ? undefined
        : {
              ...(after !== undefined && { gte: after + DAY_MS }),
              ...(before !== undefined && { lte: before - 1 }),
          }

/** The query of the picked signals. A signal that ends is one whose end is still ahead. */
function signalsQuery(signals: SignalValue[], now: number): SafetySignalsQuery {
    const query: SafetySignalsQuery = {}
    for (const signal of signals) {
        if (signal === Signal.UNUSUAL_DMS)
            query.unusual_dm_activity_until = { range: { gte: now } }
        if (signal === Signal.TIMED_OUT)
            query.communication_disabled_until = { range: { gte: now } }
        if (signal === Signal.UNUSUAL_ACCOUNT)
            query.unusual_account_activity = true
        if (signal === Signal.QUARANTINED)
            query.automod_quarantined_username = true
    }
    return query
}

/** The user_id query: the ids typed, within when the accounts were made. */
function userIdQuery(ids: string[], joinedDiscord: DayRange) {
    const range = rangeOf(joinedDiscord)
    if (!ids.length && !range) return undefined
    return {
        ...(ids.length > 0 && { or_query: ids }),
        ...(range && {
            range: {
                ...(range.gte !== undefined && {
                    gte: snowflakeFromTimestamp(range.gte),
                }),
                ...(range.lte !== undefined && {
                    lte: snowflakeFromTimestamp(range.lte),
                }),
            },
        }),
    }
}

/**
 * The members-search body of `filters`. Every filter must match (`and_query`). Ours: the signals go to `or_query`
 * when any of them will do, as the API's own any-of.
 */
export function searchBody(
    filters: MemberFilters,
    now: number,
    after?: MemberCursor,
): MemberSearchBody {
    const [names, ids] = splitQuery(filters.text)
    const and: MemberQuery = {}
    if (names.length) and.usernames = { or_query: names }
    const userId = userIdQuery(ids, filters.joinedDiscord)
    if (userId) and.user_id = userId
    const joined = rangeOf(filters.memberSince)
    if (joined) and.guild_joined_at = { range: joined }
    if (filters.roles.length)
        and.role_ids =
            filters.rolesMatch === MatchMode.ALL
                ? { and_query: filters.roles }
                : { or_query: filters.roles }
    const method = filters.joinMethod
    if (method && 'code' in method)
        and.source_invite_code = { or_query: [method.code] }
    if (method && 'source' in method)
        and.join_source_type = { or_query: [method.source] }
    const signals = filters.signals.length
        ? signalsQuery(filters.signals, now)
        : undefined
    const anySignal = signals && filters.signalsMatch === MatchMode.ANY
    if (signals && !anySignal) and.safety_signals = signals
    return {
        limit: PAGE_SIZE,
        sort: filters.sort,
        ...(Object.keys(and).length > 0 && { and_query: and }),
        ...(anySignal && { or_query: { safety_signals: signals } }),
        ...(after && { after }),
    }
}

/** How many filters differ from none, for the Clear button. The sort and text don't count. */
export const activeFilters = (filters: MemberFilters) =>
    [
        filters.memberSince.after ?? filters.memberSince.before,
        filters.joinedDiscord.after ?? filters.joinedDiscord.before,
        filters.joinMethod,
        filters.roles.length || undefined,
        filters.signals.length || undefined,
    ].filter(value => value !== undefined).length
