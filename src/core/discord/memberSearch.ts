/** Facts of Search Guild Members (POST /guilds/:id/members-search) and of prune. */

/** MemberSearchSortType (OrderBy). The USER_ID sorts order by when the account was made. */
export const MemberSearchSort = {
    JOINED_AT_DESC: 1,
    JOINED_AT_ASC: 2,
    USER_ID_DESC: 3,
    USER_ID_ASC: 4,
} as const

/** JoinSourceType: how a member joined. */
export const JoinSourceType = {
    UNSPECIFIED: 0,
    BOT: 1,
    INTEGRATION: 2,
    DISCOVERY: 3,
    HUB: 4,
    INVITE: 5,
    VANITY_URL: 6,
    MANUAL_MEMBER_VERIFICATION: 7,
    SOCIAL_LAYER_INTEGRATION_LINKED_CHANNEL: 8,
} as const

/** Most values one `or_query` or `and_query` takes. */
export const MAX_QUERY_VALUES = 10
/** Most members one search returns. */
export const MAX_SEARCH_LIMIT = 1000
/** The 202 code of a guild whose members aren't indexed yet. */
export const INDEX_NOT_READY_CODE = 110000

/** Most users one bulk ban takes. */
export const MAX_BULK_BAN = 200

/** The inactive days prune accepts. */
export const PRUNE_MIN_DAYS = 1
export const PRUNE_MAX_DAYS = 30
