/** Audit log entry types (docs.discord.food, Audit Log Event; the reference's AuditLogActions). */
export const AuditLogAction = {
    GUILD_UPDATE: 1,
    CHANNEL_CREATE: 10,
    CHANNEL_UPDATE: 11,
    CHANNEL_DELETE: 12,
    CHANNEL_OVERWRITE_CREATE: 13,
    CHANNEL_OVERWRITE_UPDATE: 14,
    CHANNEL_OVERWRITE_DELETE: 15,
    CHANNEL_POSITION_UPDATE: 16,
    MEMBER_KICK: 20,
    MEMBER_PRUNE: 21,
    MEMBER_BAN_ADD: 22,
    MEMBER_BAN_REMOVE: 23,
    MEMBER_UPDATE: 24,
    MEMBER_ROLE_UPDATE: 25,
    MEMBER_MOVE: 26,
    MEMBER_DISCONNECT: 27,
    BOT_ADD: 28,
    ROLE_CREATE: 30,
    ROLE_UPDATE: 31,
    ROLE_DELETE: 32,
    ROLE_POSITION_UPDATE: 33,
    INVITE_CREATE: 40,
    INVITE_UPDATE: 41,
    INVITE_DELETE: 42,
    WEBHOOK_CREATE: 50,
    WEBHOOK_UPDATE: 51,
    WEBHOOK_DELETE: 52,
    EMOJI_CREATE: 60,
    EMOJI_UPDATE: 61,
    EMOJI_DELETE: 62,
    MESSAGE_DELETE: 72,
    MESSAGE_BULK_DELETE: 73,
    MESSAGE_PIN: 74,
    MESSAGE_UNPIN: 75,
    INTEGRATION_CREATE: 80,
    INTEGRATION_UPDATE: 81,
    INTEGRATION_DELETE: 82,
    STAGE_INSTANCE_CREATE: 83,
    STAGE_INSTANCE_UPDATE: 84,
    STAGE_INSTANCE_DELETE: 85,
    STICKER_CREATE: 90,
    STICKER_UPDATE: 91,
    STICKER_DELETE: 92,
    GUILD_SCHEDULED_EVENT_CREATE: 100,
    GUILD_SCHEDULED_EVENT_UPDATE: 101,
    GUILD_SCHEDULED_EVENT_DELETE: 102,
    THREAD_CREATE: 110,
    THREAD_UPDATE: 111,
    THREAD_DELETE: 112,
    APPLICATION_COMMAND_PERMISSION_UPDATE: 121,
    SOUNDBOARD_SOUND_CREATE: 130,
    SOUNDBOARD_SOUND_UPDATE: 131,
    SOUNDBOARD_SOUND_DELETE: 132,
    AUTO_MODERATION_RULE_CREATE: 140,
    AUTO_MODERATION_RULE_UPDATE: 141,
    AUTO_MODERATION_RULE_DELETE: 142,
    AUTO_MODERATION_BLOCK_MESSAGE: 143,
    AUTO_MODERATION_FLAG_TO_CHANNEL: 144,
    AUTO_MODERATION_USER_COMMUNICATION_DISABLED: 145,
    AUTO_MODERATION_QUARANTINE_USER: 146,
    CREATOR_MONETIZATION_REQUEST_CREATED: 150,
    CREATOR_MONETIZATION_TERMS_ACCEPTED: 151,
    ONBOARDING_PROMPT_CREATE: 163,
    ONBOARDING_PROMPT_UPDATE: 164,
    ONBOARDING_PROMPT_DELETE: 165,
    ONBOARDING_CREATE: 166,
    ONBOARDING_UPDATE: 167,
    GUILD_HOME_FEATURE_ITEM: 171,
    GUILD_HOME_REMOVE_ITEM: 172,
    HARMFUL_LINKS_BLOCKED_MESSAGE: 180,
    HOME_SETTINGS_CREATE: 190,
    HOME_SETTINGS_UPDATE: 191,
    VOICE_CHANNEL_STATUS_CREATE: 192,
    VOICE_CHANNEL_STATUS_DELETE: 193,
    GUILD_SCHEDULED_EVENT_EXCEPTION_CREATE: 200,
    GUILD_SCHEDULED_EVENT_EXCEPTION_UPDATE: 201,
    GUILD_SCHEDULED_EVENT_EXCEPTION_DELETE: 202,
    GUILD_MEMBER_VERIFICATION_UPDATE: 210,
    GUILD_PROFILE_UPDATE: 211,
    GUILD_MIGRATE_PIN_PERMISSION: 212,
    GUILD_MIGRATE_BYPASS_SLOWMODE_PERMISSION: 213,
} as const

/** AuditLogChangeKeys that are rewritten or made up by the client, as well as the ones worded per key. */
export const AuditLogChangeKey = {
    REASON: 'reason',
    PRUNE_DELETE_DAYS: 'prune_delete_days',
    TRIGGERED_RULE_NAME: 'triggered_rule_name',
    STATUS: 'status',
    NAME: 'name',
    TYPE: 'type',
    OWNER_ID: 'owner_id',
    PREFERRED_LOCALE: 'preferred_locale',
    CHANNEL_ID: 'channel_id',
    AFK_CHANNEL_ID: 'afk_channel_id',
    AFK_TIMEOUT: 'afk_timeout',
    SYSTEM_CHANNEL_ID: 'system_channel_id',
    RULES_CHANNEL_ID: 'rules_channel_id',
    PUBLIC_UPDATES_CHANNEL_ID: 'public_updates_channel_id',
    WIDGET_CHANNEL_ID: 'widget_channel_id',
    SYSTEM_CHANNEL_FLAGS: 'system_channel_flags',
    JOIN_NOTIFICATIONS: 'join_notifications',
    PREMIUM_SUBSCRIPTIONS: 'premium_subscriptions',
    REMINDER_NOTIFICATIONS: 'reminder_notifications',
    JOIN_NOTIFICATION_REPLIES: 'join_notification_replies',
    BITRATE: 'bitrate',
    VIDEO_QUALITY_MODE: 'video_quality_mode',
    PERMISSIONS: 'permissions',
    PERMISSIONS_GRANTED: 'allow',
    PERMISSIONS_DENIED: 'deny',
    PERMISSIONS_RESET: 'reset',
    COLOR: 'color',
    COLORS: 'colors',
    EMOJI_ID: 'emoji_id',
    ROLES_ADD: '$add',
    ROLES_REMOVE: '$remove',
    ROLE_IDS: 'role_ids',
    MAX_AGE: 'max_age',
    COMMUNICATION_DISABLED_UNTIL: 'communication_disabled_until',
    SCHEDULED_START_TIME: 'scheduled_start_time',
    SCHEDULED_END_TIME: 'scheduled_end_time',
    AVAILABLE_TAGS: 'available_tags',
    APPLIED_TAGS: 'applied_tags',
    TAG_ADD: 'available_tag_add',
    TAG_EDIT: 'available_tag_edit',
    TAG_DELETE: 'available_tag_delete',
    TRIGGER_TYPE: 'trigger_type',
    TRIGGER_METADATA: 'trigger_metadata',
    EVENT_TYPE: 'event_type',
    ACTIONS: 'actions',
    EXEMPT_ROLES: 'exempt_roles',
    EXEMPT_CHANNELS: 'exempt_channels',
    ADD_KEYWORDS: '$add_keyword_filter',
    REMOVE_KEYWORDS: '$remove_keyword_filter',
    ADD_REGEX: '$add_regex_patterns',
    REMOVE_REGEX: '$remove_regex_patterns',
    ADD_ALLOW_LIST: '$add_allow_list',
    REMOVE_ALLOW_LIST: '$remove_allow_list',
} as const

/** ApplicationCommandPermissionType: what a command permission override is for. */
export const CommandPermissionType = { ROLE: 1, USER: 2, CHANNEL: 3 } as const

/** The values the changes of stages, events, onboarding and integrations are worded by. */
export const GuildScheduledEventPrivacyLevel = {
    PUBLIC: 1,
    GUILD_ONLY: 2,
} as const
export const GuildScheduledEventStatus = {
    SCHEDULED: 1,
    ACTIVE: 2,
    COMPLETED: 3,
    CANCELED: 4,
} as const
export const GuildScheduledEventEntityType = {
    NONE: 0,
    STAGE_INSTANCE: 1,
    VOICE: 2,
    EXTERNAL: 3,
} as const
export const GuildOnboardingMode = { DEFAULT: 0, ADVANCED: 1 } as const
export const IntegrationExpireBehavior = { REMOVE_ROLE: 0, KICK: 1 } as const

/** AuditLogTargetTypes: what an entry's `target_id` and changes are about. */
export type AuditLogTarget =
    | 'guild'
    | 'channel'
    | 'overwrite'
    | 'user'
    | 'role'
    | 'invite'
    | 'webhook'
    | 'emoji'
    | 'integration'
    | 'stage'
    | 'sticker'
    | 'event'
    | 'eventException'
    | 'thread'
    | 'command'
    | 'soundboard'
    | 'automodRule'
    | 'onboardingPrompt'
    | 'onboarding'
    | 'guildHome'
    | 'homeSettings'
    | 'voiceStatus'
    | 'memberVerification'
    | 'guildProfile'

const A = AuditLogAction

/** AuditLogRecord.getTargetType: the first action of each run with one target type, highest first. */
const TARGET_RANGES: [number, AuditLogTarget][] = [
    [A.GUILD_MIGRATE_PIN_PERMISSION, 'guild'],
    [A.GUILD_PROFILE_UPDATE, 'guildProfile'],
    [A.GUILD_MEMBER_VERIFICATION_UPDATE, 'memberVerification'],
    [A.GUILD_SCHEDULED_EVENT_EXCEPTION_CREATE, 'eventException'],
    [A.VOICE_CHANNEL_STATUS_CREATE, 'voiceStatus'],
    [A.HOME_SETTINGS_CREATE, 'homeSettings'],
    [A.HARMFUL_LINKS_BLOCKED_MESSAGE, 'guild'],
    [A.GUILD_HOME_FEATURE_ITEM, 'guildHome'],
    [A.ONBOARDING_CREATE, 'onboarding'],
    [A.ONBOARDING_PROMPT_CREATE, 'onboardingPrompt'],
    [A.CREATOR_MONETIZATION_REQUEST_CREATED, 'guild'],
    [A.AUTO_MODERATION_BLOCK_MESSAGE, 'user'],
    [A.AUTO_MODERATION_RULE_CREATE, 'automodRule'],
    [A.SOUNDBOARD_SOUND_CREATE, 'soundboard'],
    [A.APPLICATION_COMMAND_PERMISSION_UPDATE, 'command'],
    [A.THREAD_CREATE, 'thread'],
    [A.GUILD_SCHEDULED_EVENT_CREATE, 'event'],
    [A.STICKER_CREATE, 'sticker'],
    [A.STAGE_INSTANCE_CREATE, 'stage'],
    [A.INTEGRATION_CREATE, 'integration'],
    [A.MESSAGE_DELETE, 'user'],
    [A.EMOJI_CREATE, 'emoji'],
    [A.WEBHOOK_CREATE, 'webhook'],
    [A.INVITE_CREATE, 'invite'],
    [A.ROLE_CREATE, 'role'],
    [A.MEMBER_KICK, 'user'],
    [A.CHANNEL_OVERWRITE_CREATE, 'overwrite'],
    [A.CHANNEL_CREATE, 'channel'],
]

/** Returns an action's target type. The moves and bulk delete sit outside their runs. */
export function auditLogTarget(action: number): AuditLogTarget {
    if (
        action === A.CHANNEL_POSITION_UPDATE ||
        action === A.MESSAGE_BULK_DELETE
    )
        return 'channel'
    if (action === A.ROLE_POSITION_UPDATE) return 'role'
    return TARGET_RANGES.find(([first]) => action >= first)?.[1] ?? 'guild'
}
