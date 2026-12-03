import {
    AutomodActionType,
    AutomodEventType,
    AutomodTriggerType,
} from '../../../../../core/discord/automod'
import { ChannelType } from '../../../../../core/discord/channelType'
import { VideoQualityMode } from '../../../../../core/discord/videoQualityMode'
import { t } from '../../../../../i18n'
import { PERMISSION_BITS } from '../../../roles/permissionGroups'
import type { MessageKey } from '../../../../../i18n'
import type { PermissionName } from '../../../roles/permissionGroups'

const CHANNEL_TYPES: Partial<Record<number, MessageKey>> = {
    [ChannelType.GUILD_TEXT]: 'details.channelType.text',
    [ChannelType.GUILD_VOICE]: 'details.channelType.voice',
    [ChannelType.GUILD_CATEGORY]: 'details.channelType.category',
    [ChannelType.GUILD_ANNOUNCEMENT]: 'details.channelType.announcement',
    [ChannelType.GUILD_STAGE_VOICE]: 'details.channelType.stage',
    [ChannelType.GUILD_FORUM]: 'details.channelType.forum',
    [ChannelType.GUILD_MEDIA]: 'details.channelType.media',
    [ChannelType.ANNOUNCEMENT_THREAD]: 'details.channelType.thread',
    [ChannelType.PUBLIC_THREAD]: 'details.channelType.thread',
    [ChannelType.PRIVATE_THREAD]: 'details.channelType.privateThread',
}

export const channelTypeName = (type: unknown) => {
    const key = CHANNEL_TYPES[Number(type)]
    return key ? t(key) : String(type)
}

export const videoQualityName = (mode: unknown) =>
    t(
        mode === VideoQualityMode.FULL
            ? 'serverSettings.auditLog.value.quality720'
            : 'serverSettings.auditLog.value.qualityAuto',
    )

type ValueName = Partial<Record<number, MessageKey>>

const TRIGGERS: ValueName = {
    [AutomodTriggerType.KEYWORD]: 'serverSettings.auditLog.value.keyword',
    [AutomodTriggerType.ML_SPAM]: 'serverSettings.auditLog.value.spam',
    [AutomodTriggerType.DEFAULT_KEYWORD_LIST]:
        'serverSettings.auditLog.value.commonWords',
    [AutomodTriggerType.MENTION_SPAM]:
        'serverSettings.auditLog.value.mentionSpam',
    [AutomodTriggerType.USER_PROFILE]:
        'serverSettings.auditLog.value.profileWords',
    [AutomodTriggerType.APPLICATION]: 'serverSettings.auditLog.value.appRule',
}
const ACTIONS: ValueName = {
    [AutomodActionType.BLOCK_MESSAGE]:
        'serverSettings.auditLog.value.blockMessage',
    [AutomodActionType.FLAG_TO_CHANNEL]:
        'serverSettings.auditLog.value.sendAlert',
    [AutomodActionType.USER_COMMUNICATION_DISABLED]:
        'serverSettings.auditLog.value.timeoutUser',
    [AutomodActionType.QUARANTINE_USER]:
        'serverSettings.auditLog.value.quarantine',
}
const EVENTS: ValueName = {
    [AutomodEventType.MESSAGE_SEND]:
        'serverSettings.auditLog.value.messageSend',
    [AutomodEventType.GUILD_MEMBER_JOIN_OR_UPDATE]:
        'serverSettings.auditLog.value.memberJoin',
}

const named = (names: ValueName) => (value: unknown) =>
    t(names[Number(value)] ?? 'serverSettings.auditLog.value.unknown')

/** AutomodRuleUtils' triggerTypeToName, actionTypeToName and eventTypeToName. */
export const triggerName = named(TRIGGERS)
export const automodActionName = named(ACTIONS)
export const eventName = named(EVENTS)

/** getStringForPermission's names that differ from the role editor's. */
const PERMISSION_NAMES: Partial<Record<PermissionName, MessageKey>> = {
    SEND_MESSAGES: 'serverSettings.auditLog.permission.sendMessages',
    SEND_MESSAGES_IN_THREADS:
        'serverSettings.auditLog.permission.sendInThreads',
    SEND_TTS_MESSAGES: 'serverSettings.auditLog.permission.sendTts',
    MANAGE_THREADS: 'serverSettings.auditLog.permission.manageThreads',
    REQUEST_TO_SPEAK: 'serverSettings.auditLog.permission.requestToSpeak',
}
/** The names two permissions take on a channel. */
const CHANNEL_PERMISSION_NAMES: Partial<Record<PermissionName, MessageKey>> = {
    MANAGE_CHANNELS: 'serverSettings.auditLog.permission.manageChannel',
    VIEW_CHANNEL: 'serverSettings.auditLog.permission.viewChannel',
}

/** Returns the names of the permissions set in `bits`. */
export function permissionNames(bits: bigint, onChannel: boolean): string[] {
    return (Object.keys(PERMISSION_BITS) as PermissionName[])
        .filter(name => bits & PERMISSION_BITS[name])
        .map(name =>
            t(
                (onChannel ? CHANNEL_PERMISSION_NAMES[name] : undefined) ??
                    PERMISSION_NAMES[name] ??
                    (`serverSettings.roles.permission.${name}.title` as MessageKey),
            ),
        )
}
