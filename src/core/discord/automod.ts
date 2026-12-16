/** AutomodTriggerType: what an AutoMod rule watches for. */
export const AutomodTriggerType = {
    KEYWORD: 1,
    ML_SPAM: 3,
    DEFAULT_KEYWORD_LIST: 4,
    MENTION_SPAM: 5,
    USER_PROFILE: 6,
    APPLICATION: 8,
} as const

/** AutomodActionType: what a rule does. */
export const AutomodActionType = {
    BLOCK_MESSAGE: 1,
    FLAG_TO_CHANNEL: 2,
    USER_COMMUNICATION_DISABLED: 3,
    QUARANTINE_USER: 4,
} as const

/** AutomodEventType: when a rule runs. */
export const AutomodEventType = {
    MESSAGE_SEND: 1,
    GUILD_MEMBER_JOIN_OR_UPDATE: 2,
} as const

/** AbortCodes for a request AutoMod blocked (AutomodErrorUtils.AUTOMOD_ERROR_CODES). */
export const AutomodAbortCode = {
    MESSAGE_BLOCKED: 200000,
    TITLE_BLOCKED: 200001,
} as const
