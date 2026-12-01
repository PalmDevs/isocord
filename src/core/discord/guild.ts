/** Constants GuildFeatures. */
export const GuildFeature = {
    COMMUNITY: 'COMMUNITY',
    HUB: 'HUB',
    DISCOVERABLE: 'DISCOVERABLE',
    VERIFIED: 'VERIFIED',
    PARTNERED: 'PARTNERED',
    INTERNAL_EMPLOYEE_ONLY: 'INTERNAL_EMPLOYEE_ONLY',
    ANIMATED_BANNER: 'ANIMATED_BANNER',
    GUILD_TAGS: 'GUILD_TAGS',
    GUILD_ONBOARDING: 'GUILD_ONBOARDING',
    GUILD_ONBOARDING_HAS_PROMPTS: 'GUILD_ONBOARDING_HAS_PROMPTS',
    FORWARDING_DISABLED: 'FORWARDING_DISABLED',
    NEWS: 'NEWS',
    MEMBER_VERIFICATION_MANUAL_APPROVAL: 'MEMBER_VERIFICATION_MANUAL_APPROVAL',
    MEMBER_VERIFICATION_GATE_ENABLED: 'MEMBER_VERIFICATION_GATE_ENABLED',
    /** Voice at the top boost tier's bitrate, whatever the tier. */
    VIP_REGIONS: 'VIP_REGIONS',
} as const

/** guild_member/GuildMemberConstants GuildMemberFlags. */
export const GuildMemberFlags = {
    COMPLETED_ONBOARDING: 2,
    BYPASSES_VERIFICATION: 4,
    STARTED_ONBOARDING: 8,
    AUTOMOD_QUARANTINED_USERNAME_OR_GUILD_NICKNAME: 128,
    AUTOMOD_QUARANTINED_BIO: 256,
    AUTOMOD_QUARANTINED_SERVER_TAG: 1024,
} as const

/** AutomodPermissionUtils AUTOMOD_QUARANTINED_PROFILE_FLAGS, as one mask. */
export const AUTOMOD_QUARANTINED_PROFILE =
    GuildMemberFlags.AUTOMOD_QUARANTINED_USERNAME_OR_GUILD_NICKNAME |
    GuildMemberFlags.AUTOMOD_QUARANTINED_BIO |
    GuildMemberFlags.AUTOMOD_QUARANTINED_SERVER_TAG

/** Constants VerificationLevels. */
export const VerificationLevel = {
    NONE: 0,
    LOW: 1,
    MEDIUM: 2,
    HIGH: 3,
    VERY_HIGH: 4,
} as const

/** Longest server name (docs.discord.food, Create Guild). */
export const MAX_GUILD_NAME_LENGTH = 100

/** CreateGuildConstants' CREATE template: "Create My Own". */
export const DEFAULT_GUILD_TEMPLATE = '2TffvPucqHkN'

/** Constants MAX_NICKNAME_LENGTH: longest server nickname. */
export const MAX_NICKNAME_LENGTH = 32
