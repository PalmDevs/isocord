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
    /** Boost perks: a banner, an invite background, a custom invite link. */
    BANNER: 'BANNER',
    INVITE_SPLASH: 'INVITE_SPLASH',
    VANITY_URL: 'VANITY_URL',
    ANIMATED_ICON: 'ANIMATED_ICON',
    /** Invites are paused. */
    INVITES_DISABLED: 'INVITES_DISABLED',
    /** Raise the emoji and sticker slots past the boost tier's. */
    MORE_EMOJI: 'MORE_EMOJI',
    MORE_STICKERS: 'MORE_STICKERS',
    /** A Community server's Activity Alerts are off. */
    RAID_ALERTS_DISABLED: 'RAID_ALERTS_DISABLED',
    /** Another server's Activity Alerts are on. */
    NON_COMMUNITY_RAID_ALERTS: 'NON_COMMUNITY_RAID_ALERTS',
    /** Only administrators may prune members (canPruneGuildMembers). */
    PRUNE_REQUIRES_ADMIN: 'PRUNE_REQUIRES_ADMIN',
    /** Anyone may look at the server before joining it (lurking). */
    PREVIEW_ENABLED: 'PREVIEW_ENABLED',
} as const

/** Whether a server can be joined as a lurker, to preview it. */
export const canPreviewGuild = (guild: {
    features?: readonly string[]
}): boolean => guild.features?.includes(GuildFeature.PREVIEW_ENABLED) === true

/** shouldShowMembershipVerificationGate: the user has yet to pass the server's verification gate. */
export const hasVerificationGate = (guild: {
    myPending?: boolean
    features?: readonly string[]
}): boolean =>
    guild.myPending === true &&
    guild.features?.includes(GuildFeature.MEMBER_VERIFICATION_GATE_ENABLED) ===
        true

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

/** CommunicationDisabledUtils.isCommunicationDisabled: when the user's timeout ends, undefined without one. */
export function timeoutEnd(
    guild: { myTimeoutUntil?: string | null } | undefined,
    now: number,
): number | undefined {
    const until = guild?.myTimeoutUntil
    const end = until ? Date.parse(until) : 0
    return end > now ? end : undefined
}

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

/** Constants SystemChannelFlags: each bit turns a kind of system message off. */
export const SystemChannelFlags = {
    SUPPRESS_JOIN_NOTIFICATIONS: 1 << 0,
    SUPPRESS_PREMIUM_SUBSCRIPTIONS: 1 << 1,
    SUPPRESS_GUILD_REMINDER_NOTIFICATIONS: 1 << 2,
    SUPPRESS_JOIN_NOTIFICATION_REPLIES: 1 << 3,
    SUPPRESS_ROLE_SUBSCRIPTION_PURCHASE_NOTIFICATIONS: 1 << 4,
    SUPPRESS_ROLE_SUBSCRIPTION_PURCHASE_NOTIFICATION_REPLIES: 1 << 5,
} as const

/** Constants UserNotificationSettings, the values of a server's `default_message_notifications`. */
export const DefaultMessageNotifications = {
    ALL_MESSAGES: 0,
    ONLY_MENTIONS: 1,
} as const

/** Constants GuildExplicitContentFilterTypes. */
export const ExplicitContentFilter = {
    DISABLED: 0,
    MEMBERS_WITHOUT_ROLES: 1,
    ALL_MEMBERS: 2,
} as const

/** Constants GuildNSFWContentLevel. */
export const GuildNsfwLevel = {
    DEFAULT: 0,
    EXPLICIT: 1,
    SAFE: 2,
    AGE_RESTRICTED: 3,
} as const

/** Constants MFALevels: whether moderators need two-factor auth. */
export const MfaLevel = {
    NONE: 0,
    ELEVATED: 1,
} as const
