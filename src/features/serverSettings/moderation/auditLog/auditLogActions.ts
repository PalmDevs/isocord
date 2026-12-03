import { AuditLogAction as A } from '../../../../core/discord/auditLog'
import type { IconName } from '../../../../design/icons/Icon'
import type { MessageKey } from '../../../../i18n'

/** AuditLogRecord's getActionType: whether an entry made, changed or removed something. */
export type AuditLogKind = 'create' | 'update' | 'delete'

const CREATES: ReadonlySet<number> = new Set([
    A.CHANNEL_CREATE,
    A.CHANNEL_OVERWRITE_CREATE,
    A.MEMBER_BAN_REMOVE,
    A.ROLE_CREATE,
    A.INVITE_CREATE,
    A.WEBHOOK_CREATE,
    A.EMOJI_CREATE,
    A.STICKER_CREATE,
    A.MESSAGE_PIN,
    A.BOT_ADD,
    A.INTEGRATION_CREATE,
    A.STAGE_INSTANCE_CREATE,
    A.GUILD_SCHEDULED_EVENT_CREATE,
    A.THREAD_CREATE,
    A.AUTO_MODERATION_RULE_CREATE,
    A.CREATOR_MONETIZATION_REQUEST_CREATED,
    A.ONBOARDING_PROMPT_CREATE,
    A.ONBOARDING_CREATE,
    A.GUILD_HOME_FEATURE_ITEM,
    A.SOUNDBOARD_SOUND_CREATE,
    A.HOME_SETTINGS_CREATE,
    A.VOICE_CHANNEL_STATUS_CREATE,
])
const DELETES: ReadonlySet<number> = new Set([
    A.CHANNEL_DELETE,
    A.CHANNEL_OVERWRITE_DELETE,
    A.MEMBER_KICK,
    A.MEMBER_PRUNE,
    A.MEMBER_BAN_ADD,
    A.ROLE_DELETE,
    A.INVITE_DELETE,
    A.WEBHOOK_DELETE,
    A.EMOJI_DELETE,
    A.STICKER_DELETE,
    A.MESSAGE_DELETE,
    A.MESSAGE_BULK_DELETE,
    A.MESSAGE_UNPIN,
    A.INTEGRATION_DELETE,
    A.MEMBER_DISCONNECT,
    A.STAGE_INSTANCE_DELETE,
    A.GUILD_SCHEDULED_EVENT_DELETE,
    A.GUILD_SCHEDULED_EVENT_EXCEPTION_DELETE,
    A.THREAD_DELETE,
    A.AUTO_MODERATION_BLOCK_MESSAGE,
    A.AUTO_MODERATION_RULE_DELETE,
    A.ONBOARDING_PROMPT_DELETE,
    A.GUILD_HOME_REMOVE_ITEM,
    A.SOUNDBOARD_SOUND_DELETE,
    A.VOICE_CHANNEL_STATUS_DELETE,
])

/** The kind of an entry: the reference's lists, every other entry an update. */
export const actionKind = (action: number): AuditLogKind =>
    CREATES.has(action) ? 'create' : DELETES.has(action) ? 'delete' : 'update'

/** The highest action of each target type (getTargetType's ranges), with AuditLogActionIcon's icon. */
const TARGET_ICONS: [number, IconName][] = [
    [A.GUILD_UPDATE, 'CircleInformationIcon'],
    [A.CHANNEL_DELETE, 'ChannelListIcon'],
    [A.CHANNEL_POSITION_UPDATE, 'ChannelListIcon'],
    [A.BOT_ADD, 'GroupIcon'],
    [A.ROLE_POSITION_UPDATE, 'FlagIcon'],
    [A.INVITE_DELETE, 'LinkIcon'],
    [A.WEBHOOK_DELETE, 'WebhookIcon'],
    [A.EMOJI_DELETE, 'ReactionIcon'],
    [A.MESSAGE_UNPIN, 'GroupIcon'],
    [A.INTEGRATION_DELETE, 'PuzzlePieceIcon'],
    [A.STAGE_INSTANCE_DELETE, 'StageIcon'],
    [A.STICKER_DELETE, 'StickerIcon'],
    [A.GUILD_SCHEDULED_EVENT_DELETE, 'CalendarIcon'],
    [A.THREAD_DELETE, 'ThreadIcon'],
    [A.APPLICATION_COMMAND_PERMISSION_UPDATE, 'SlashBoxIcon'],
    [A.SOUNDBOARD_SOUND_DELETE, 'SoundboardIcon'],
    [A.AUTO_MODERATION_RULE_DELETE, 'WebhookIcon'],
    [A.AUTO_MODERATION_QUARANTINE_USER, 'RobotIcon'],
    [A.ONBOARDING_UPDATE, 'GroupIcon'],
    [A.GUILD_HOME_REMOVE_ITEM, 'HomeIcon'],
    [A.HOME_SETTINGS_UPDATE, 'GroupIcon'],
    [A.VOICE_CHANNEL_STATUS_DELETE, 'ChannelListIcon'],
    [A.GUILD_SCHEDULED_EVENT_EXCEPTION_DELETE, 'CalendarIcon'],
    [A.GUILD_MEMBER_VERIFICATION_UPDATE, 'GroupIcon'],
    [A.GUILD_PROFILE_UPDATE, 'CircleInformationIcon'],
]

/** AuditLogActionIcon's icon: a chat bubble for deleted messages, else its target type's. */
export function actionIcon(action: number): IconName {
    if (action === A.MESSAGE_DELETE) return 'ChatIcon'
    // Bulk deletes are a channel's, as getTargetType has it.
    if (action === A.MESSAGE_BULK_DELETE) return 'ChannelListIcon'
    return (
        TARGET_ICONS.find(([last]) => action <= last)?.[1] ??
        'CircleQuestionIcon'
    )
}

/** ACTION_FILTER_ITEMS: every action to filter by, All Actions first (null). */
export const ACTION_FILTERS: { action: number | null; label: MessageKey }[] = [
    { action: null, label: 'serverSettings.auditLog.action.all' },
    {
        action: A.GUILD_UPDATE,
        label: 'serverSettings.auditLog.action.guildUpdate',
    },
    {
        action: A.CHANNEL_CREATE,
        label: 'serverSettings.auditLog.action.channelCreate',
    },
    {
        action: A.CHANNEL_UPDATE,
        label: 'serverSettings.auditLog.action.channelUpdate',
    },
    {
        action: A.CHANNEL_DELETE,
        label: 'serverSettings.auditLog.action.channelDelete',
    },
    {
        action: A.CHANNEL_OVERWRITE_CREATE,
        label: 'serverSettings.auditLog.action.channelOverwriteCreate',
    },
    {
        action: A.CHANNEL_OVERWRITE_UPDATE,
        label: 'serverSettings.auditLog.action.channelOverwriteUpdate',
    },
    {
        action: A.CHANNEL_OVERWRITE_DELETE,
        label: 'serverSettings.auditLog.action.channelOverwriteDelete',
    },
    {
        action: A.CHANNEL_POSITION_UPDATE,
        label: 'serverSettings.auditLog.action.channelPositionUpdate',
    },
    {
        action: A.MEMBER_KICK,
        label: 'serverSettings.auditLog.action.memberKick',
    },
    {
        action: A.MEMBER_PRUNE,
        label: 'serverSettings.auditLog.action.memberPrune',
    },
    {
        action: A.MEMBER_BAN_ADD,
        label: 'serverSettings.auditLog.action.memberBanAdd',
    },
    {
        action: A.MEMBER_BAN_REMOVE,
        label: 'serverSettings.auditLog.action.memberBanRemove',
    },
    {
        action: A.MEMBER_UPDATE,
        label: 'serverSettings.auditLog.action.memberUpdate',
    },
    {
        action: A.MEMBER_ROLE_UPDATE,
        label: 'serverSettings.auditLog.action.memberRoleUpdate',
    },
    {
        action: A.MEMBER_MOVE,
        label: 'serverSettings.auditLog.action.memberMove',
    },
    {
        action: A.MEMBER_DISCONNECT,
        label: 'serverSettings.auditLog.action.memberDisconnect',
    },
    { action: A.BOT_ADD, label: 'serverSettings.auditLog.action.botAdd' },
    {
        action: A.THREAD_CREATE,
        label: 'serverSettings.auditLog.action.threadCreate',
    },
    {
        action: A.THREAD_UPDATE,
        label: 'serverSettings.auditLog.action.threadUpdate',
    },
    {
        action: A.THREAD_DELETE,
        label: 'serverSettings.auditLog.action.threadDelete',
    },
    {
        action: A.ROLE_CREATE,
        label: 'serverSettings.auditLog.action.roleCreate',
    },
    {
        action: A.ROLE_UPDATE,
        label: 'serverSettings.auditLog.action.roleUpdate',
    },
    {
        action: A.ROLE_DELETE,
        label: 'serverSettings.auditLog.action.roleDelete',
    },
    {
        action: A.ROLE_POSITION_UPDATE,
        label: 'serverSettings.auditLog.action.rolePositionUpdate',
    },
    {
        action: A.ONBOARDING_PROMPT_CREATE,
        label: 'serverSettings.auditLog.action.onboardingPromptCreate',
    },
    {
        action: A.ONBOARDING_PROMPT_UPDATE,
        label: 'serverSettings.auditLog.action.onboardingPromptUpdate',
    },
    {
        action: A.ONBOARDING_PROMPT_DELETE,
        label: 'serverSettings.auditLog.action.onboardingPromptDelete',
    },
    {
        action: A.ONBOARDING_CREATE,
        label: 'serverSettings.auditLog.action.onboardingCreate',
    },
    {
        action: A.ONBOARDING_UPDATE,
        label: 'serverSettings.auditLog.action.onboardingUpdate',
    },
    {
        action: A.HOME_SETTINGS_CREATE,
        label: 'serverSettings.auditLog.action.homeSettingsCreate',
    },
    {
        action: A.HOME_SETTINGS_UPDATE,
        label: 'serverSettings.auditLog.action.homeSettingsUpdate',
    },
    {
        action: A.INVITE_CREATE,
        label: 'serverSettings.auditLog.action.inviteCreate',
    },
    {
        action: A.INVITE_UPDATE,
        label: 'serverSettings.auditLog.action.inviteUpdate',
    },
    {
        action: A.INVITE_DELETE,
        label: 'serverSettings.auditLog.action.inviteDelete',
    },
    {
        action: A.WEBHOOK_CREATE,
        label: 'serverSettings.auditLog.action.webhookCreate',
    },
    {
        action: A.WEBHOOK_UPDATE,
        label: 'serverSettings.auditLog.action.webhookUpdate',
    },
    {
        action: A.WEBHOOK_DELETE,
        label: 'serverSettings.auditLog.action.webhookDelete',
    },
    {
        action: A.EMOJI_CREATE,
        label: 'serverSettings.auditLog.action.emojiCreate',
    },
    {
        action: A.EMOJI_UPDATE,
        label: 'serverSettings.auditLog.action.emojiUpdate',
    },
    {
        action: A.EMOJI_DELETE,
        label: 'serverSettings.auditLog.action.emojiDelete',
    },
    {
        action: A.MESSAGE_DELETE,
        label: 'serverSettings.auditLog.action.messageDelete',
    },
    {
        action: A.MESSAGE_BULK_DELETE,
        label: 'serverSettings.auditLog.action.messageBulkDelete',
    },
    {
        action: A.MESSAGE_PIN,
        label: 'serverSettings.auditLog.action.messagePin',
    },
    {
        action: A.MESSAGE_UNPIN,
        label: 'serverSettings.auditLog.action.messageUnpin',
    },
    {
        action: A.INTEGRATION_CREATE,
        label: 'serverSettings.auditLog.action.integrationCreate',
    },
    {
        action: A.INTEGRATION_UPDATE,
        label: 'serverSettings.auditLog.action.integrationUpdate',
    },
    {
        action: A.INTEGRATION_DELETE,
        label: 'serverSettings.auditLog.action.integrationDelete',
    },
    {
        action: A.STICKER_CREATE,
        label: 'serverSettings.auditLog.action.stickerCreate',
    },
    {
        action: A.STICKER_UPDATE,
        label: 'serverSettings.auditLog.action.stickerUpdate',
    },
    {
        action: A.STICKER_DELETE,
        label: 'serverSettings.auditLog.action.stickerDelete',
    },
    {
        action: A.STAGE_INSTANCE_CREATE,
        label: 'serverSettings.auditLog.action.stageInstanceCreate',
    },
    {
        action: A.STAGE_INSTANCE_UPDATE,
        label: 'serverSettings.auditLog.action.stageInstanceUpdate',
    },
    {
        action: A.STAGE_INSTANCE_DELETE,
        label: 'serverSettings.auditLog.action.stageInstanceDelete',
    },
    {
        action: A.GUILD_SCHEDULED_EVENT_CREATE,
        label: 'serverSettings.auditLog.action.guildScheduledEventCreate',
    },
    {
        action: A.GUILD_SCHEDULED_EVENT_UPDATE,
        label: 'serverSettings.auditLog.action.guildScheduledEventUpdate',
    },
    {
        action: A.GUILD_SCHEDULED_EVENT_DELETE,
        label: 'serverSettings.auditLog.action.guildScheduledEventDelete',
    },
    {
        action: A.APPLICATION_COMMAND_PERMISSION_UPDATE,
        label: 'serverSettings.auditLog.action.applicationCommandPermissionUpdate',
    },
    {
        action: A.AUTO_MODERATION_BLOCK_MESSAGE,
        label: 'serverSettings.auditLog.action.autoModerationBlockMessage',
    },
    {
        action: A.AUTO_MODERATION_RULE_CREATE,
        label: 'serverSettings.auditLog.action.autoModerationRuleCreate',
    },
    {
        action: A.AUTO_MODERATION_RULE_UPDATE,
        label: 'serverSettings.auditLog.action.autoModerationRuleUpdate',
    },
    {
        action: A.AUTO_MODERATION_RULE_DELETE,
        label: 'serverSettings.auditLog.action.autoModerationRuleDelete',
    },
    {
        action: A.GUILD_HOME_FEATURE_ITEM,
        label: 'serverSettings.auditLog.action.guildHomeFeatureItem',
    },
    {
        action: A.GUILD_HOME_REMOVE_ITEM,
        label: 'serverSettings.auditLog.action.guildHomeRemoveItem',
    },
    {
        action: A.SOUNDBOARD_SOUND_CREATE,
        label: 'serverSettings.auditLog.action.soundboardSoundCreate',
    },
    {
        action: A.SOUNDBOARD_SOUND_UPDATE,
        label: 'serverSettings.auditLog.action.soundboardSoundUpdate',
    },
    {
        action: A.SOUNDBOARD_SOUND_DELETE,
        label: 'serverSettings.auditLog.action.soundboardSoundDelete',
    },
    {
        action: A.VOICE_CHANNEL_STATUS_CREATE,
        label: 'serverSettings.auditLog.action.voiceChannelStatusCreate',
    },
    {
        action: A.VOICE_CHANNEL_STATUS_DELETE,
        label: 'serverSettings.auditLog.action.voiceChannelStatusDelete',
    },
]
