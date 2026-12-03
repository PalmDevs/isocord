import { AuditLogAction as A } from '../../../../core/discord/auditLog'
import { ChannelType } from '../../../../core/discord/channelType'
import type { MessageKey } from '../../../../i18n'
import type { AuditLogEntry } from '../../../../stores/auditLog'

/** getChangeTitle's message of each action, by its key under `serverSettings.auditLog.title`. */
const TITLES: Partial<Record<number, string>> = {
    [A.GUILD_UPDATE]: 'guildUpdate',
    [A.CHANNEL_UPDATE]: 'channelUpdate',
    [A.CHANNEL_DELETE]: 'channelDelete',
    [A.CHANNEL_OVERWRITE_CREATE]: 'overwriteCreate',
    [A.CHANNEL_OVERWRITE_UPDATE]: 'overwriteUpdate',
    [A.CHANNEL_OVERWRITE_DELETE]: 'overwriteDelete',
    [A.MEMBER_KICK]: 'memberKick',
    [A.MEMBER_BAN_ADD]: 'banAdd',
    [A.MEMBER_BAN_REMOVE]: 'banRemove',
    [A.MEMBER_UPDATE]: 'memberUpdate',
    [A.MEMBER_ROLE_UPDATE]: 'memberRoleUpdate',
    [A.BOT_ADD]: 'botAdd',
    [A.ROLE_CREATE]: 'roleCreate',
    [A.ROLE_UPDATE]: 'roleUpdate',
    [A.ROLE_DELETE]: 'roleDelete',
    [A.INVITE_CREATE]: 'inviteCreate',
    [A.INVITE_UPDATE]: 'inviteUpdate',
    [A.INVITE_DELETE]: 'inviteDelete',
    [A.WEBHOOK_CREATE]: 'webhookCreate',
    [A.WEBHOOK_UPDATE]: 'webhookUpdate',
    [A.WEBHOOK_DELETE]: 'webhookDelete',
    [A.EMOJI_CREATE]: 'emojiCreate',
    [A.EMOJI_UPDATE]: 'emojiUpdate',
    [A.EMOJI_DELETE]: 'emojiDelete',
    [A.MESSAGE_PIN]: 'messagePin',
    [A.MESSAGE_UNPIN]: 'messageUnpin',
    [A.INTEGRATION_CREATE]: 'integrationCreate',
    [A.INTEGRATION_UPDATE]: 'integrationUpdate',
    [A.INTEGRATION_DELETE]: 'integrationDelete',
    [A.STAGE_INSTANCE_CREATE]: 'stageCreate',
    [A.STAGE_INSTANCE_UPDATE]: 'stageUpdate',
    [A.STICKER_CREATE]: 'stickerCreate',
    [A.STICKER_UPDATE]: 'stickerUpdate',
    [A.STICKER_DELETE]: 'stickerDelete',
    [A.GUILD_SCHEDULED_EVENT_CREATE]: 'eventCreate',
    [A.GUILD_SCHEDULED_EVENT_UPDATE]: 'eventUpdate',
    [A.GUILD_SCHEDULED_EVENT_DELETE]: 'eventDelete',
    [A.THREAD_UPDATE]: 'threadUpdate',
    [A.THREAD_DELETE]: 'threadDelete',
    [A.APPLICATION_COMMAND_PERMISSION_UPDATE]: 'commandPermissionUpdate',
    [A.AUTO_MODERATION_BLOCK_MESSAGE]: 'automodBlock',
    [A.AUTO_MODERATION_FLAG_TO_CHANNEL]: 'automodFlag',
    [A.AUTO_MODERATION_USER_COMMUNICATION_DISABLED]: 'automodTimeout',
    [A.AUTO_MODERATION_QUARANTINE_USER]: 'automodQuarantine',
    [A.CREATOR_MONETIZATION_REQUEST_CREATED]: 'monetizationRequest',
    [A.CREATOR_MONETIZATION_TERMS_ACCEPTED]: 'monetizationTerms',
    [A.AUTO_MODERATION_RULE_CREATE]: 'automodRuleCreate',
    [A.AUTO_MODERATION_RULE_UPDATE]: 'automodRuleUpdate',
    [A.AUTO_MODERATION_RULE_DELETE]: 'automodRuleDelete',
    [A.ONBOARDING_PROMPT_CREATE]: 'promptCreate',
    [A.ONBOARDING_PROMPT_UPDATE]: 'promptUpdate',
    [A.ONBOARDING_PROMPT_DELETE]: 'promptDelete',
    [A.ONBOARDING_CREATE]: 'onboardingCreate',
    [A.ONBOARDING_UPDATE]: 'onboardingUpdate',
    [A.HOME_SETTINGS_CREATE]: 'homeSettingsCreate',
    [A.HOME_SETTINGS_UPDATE]: 'homeSettingsUpdate',
    [A.GUILD_HOME_FEATURE_ITEM]: 'homeFeature',
    [A.GUILD_HOME_REMOVE_ITEM]: 'homeRemove',
    [A.SOUNDBOARD_SOUND_CREATE]: 'soundCreate',
    [A.SOUNDBOARD_SOUND_UPDATE]: 'soundUpdate',
    [A.SOUNDBOARD_SOUND_DELETE]: 'soundDelete',
    [A.VOICE_CHANNEL_STATUS_CREATE]: 'voiceStatusCreate',
    [A.VOICE_CHANNEL_STATUS_DELETE]: 'voiceStatusDelete',
    [A.GUILD_MEMBER_VERIFICATION_UPDATE]: 'verificationUpdate',
    [A.GUILD_PROFILE_UPDATE]: 'profileUpdate',
    [A.GUILD_MIGRATE_PIN_PERMISSION]: 'pinPermission',
    [A.GUILD_MIGRATE_BYPASS_SLOWMODE_PERMISSION]: 'slowmodePermission',
}

/** The titles that count something, by their key, with the option that holds the count. */
const COUNTED: Partial<Record<number, [string, 'count' | 'members_removed']>> =
    {
        [A.CHANNEL_POSITION_UPDATE]: ['channelMove', 'count'],
        [A.ROLE_POSITION_UPDATE]: ['roleMove', 'count'],
        [A.MEMBER_PRUNE]: ['memberPrune', 'members_removed'],
        [A.MEMBER_MOVE]: ['memberMove', 'count'],
        [A.MEMBER_DISCONNECT]: ['memberDisconnect', 'count'],
        [A.MESSAGE_DELETE]: ['messageDelete', 'count'],
        [A.MESSAGE_BULK_DELETE]: ['messageBulkDelete', 'count'],
    }

/** CHANNEL_CREATE's title by the new channel's type. Other types are a text channel. */
const CHANNEL_CREATE_TITLES: Partial<Record<number, string>> = {
    [ChannelType.GUILD_STAGE_VOICE]: 'channelCreateStage',
    [ChannelType.GUILD_VOICE]: 'channelCreateVoice',
    [ChannelType.GUILD_CATEGORY]: 'channelCreateCategory',
    [ChannelType.GUILD_FORUM]: 'channelCreateForum',
    [ChannelType.GUILD_MEDIA]: 'channelCreateMedia',
    [ChannelType.GUILD_ANNOUNCEMENT]: 'channelCreateAnnouncement',
}

/** THREAD_CREATE's title by the thread's type. */
const THREAD_CREATE_TITLES: Partial<Record<number, string>> = {
    [ChannelType.PRIVATE_THREAD]: 'threadCreatePrivate',
    [ChannelType.ANNOUNCEMENT_THREAD]: 'threadCreateAnnouncement',
}

const newType = (entry: AuditLogEntry) => {
    const value = entry.changes?.find(
        change => change.key === 'type',
    )?.new_value
    return typeof value === 'number' ? value : undefined
}

/**
 * getChangeTitle: the message of an entry, with `{user}`, `{target}`, `{channel}` and `{count}` in it, and the
 * count it needs. Ours: an action the reference has no title for reads as "made changes to" the target.
 */
export function auditLogTitle(entry: AuditLogEntry): {
    key: MessageKey
    count?: number
} {
    const action = entry.action_type
    const counted = COUNTED[action]
    if (counted) {
        const count = Number(entry.options?.[counted[1]] ?? 1) || 1
        return {
            key: `serverSettings.auditLog.title.${counted[0]}.${count === 1 ? 'one' : 'other'}` as MessageKey,
            count,
        }
    }
    const type = newType(entry)
    const name =
        action === A.CHANNEL_CREATE
            ? (CHANNEL_CREATE_TITLES[type ?? -1] ?? 'channelCreateText')
            : action === A.THREAD_CREATE
              ? (THREAD_CREATE_TITLES[type ?? -1] ?? 'threadCreate')
              : action === A.STAGE_INSTANCE_DELETE
                ? entry.user_id
                    ? 'stageDelete'
                    : 'stageDeleteInactive'
                : (TITLES[action] ?? 'guildUpdate')
    return { key: `serverSettings.auditLog.title.${name}` as MessageKey }
}
