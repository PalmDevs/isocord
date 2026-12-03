/** GuildProfileLimits.MAX_DESCRIPTION_LENGTH: longest server description. */
export const MAX_GUILD_DESCRIPTION_LENGTH = 300

/** GuildSettingsModalOverview's AFK timeout options, in seconds. */
export const AFK_TIMEOUTS = [60, 300, 900, 1800, 3600] as const

/** The timeout shown while the server has none set (the second option, 5 minutes). */
export const DEFAULT_AFK_TIMEOUT = AFK_TIMEOUTS[1]

/** GuildProfileVisibility: who can see the server's profile. */
export const GuildProfileVisibility = {
    NOT_SPECIFIED: 0,
    PUBLIC: 1,
    RESTRICTED: 2,
    PUBLIC_WITH_RECRUITMENT: 3,
} as const

/** MemberVerificationConstants: the most rules a server can have, and the longest rule. */
export const MAX_RULES = 16
export const MAX_RULE_LENGTH = 300
