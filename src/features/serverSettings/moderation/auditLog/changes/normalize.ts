import {
    AuditLogAction as A,
    auditLogTarget,
    CommandPermissionType,
    AuditLogChangeKey as K,
} from '../../../../../core/discord/auditLog'
import { LANGUAGES } from '../../../../../core/discord/languages'
import { OverwriteType } from '../../../../../core/discord/permissions'
import { t } from '../../../../../i18n'
import { calendarTimestamp, formatTimestamp } from '../../../../chat/timestamp'
import { maxAgeOptions } from '../../../../servers/guildActions/invite/inviteOptions'
import { actionKind } from '../auditLogActions'
import { channelLabel, mapValues } from './context'
import { transformAutomod } from './normalizeAutomod'
import { transformTags } from './normalizeTags'
import { channelTypeName, permissionNames, videoQualityName } from './values'
import type { AuditLogTarget } from '../../../../../core/discord/auditLog'
import type {
    AuditLogChange,
    AuditLogEntry,
} from '../../../../../stores/auditLog'
import type { AuditChange, AuditLogContext } from './context'

const SECONDS_PER_MINUTE = 60
const BITS_PER_KILOBIT = 1000
const HEX_RADIX = 16
const HEX_DIGITS = 6

/** shouldNotRenderChangeDetail's table: the keys each target type leaves out. */
const HIDDEN: Partial<Record<AuditLogTarget, string[]>> = {
    channel: ['id', 'permission_overwrites'],
    overwrite: ['type', 'id', 'permission_overwrites'],
    invite: ['inviter_id', 'uses'],
    webhook: ['type', 'application_id'],
    integration: ['type', 'name'],
    thread: ['id', 'type'],
    sticker: ['id', 'type', 'asset', 'format_type', 'available', 'guild_id'],
    guildHome: ['entity_type'],
    onboarding: ['prompts'],
    soundboard: ['id', 'sound_id'],
}

/** The deletions that show more than their reason. */
const DETAILED_DELETES: ReadonlySet<number> = new Set([
    A.MEMBER_BAN_ADD,
    A.MEMBER_KICK,
    A.MEMBER_PRUNE,
])

const CHANNEL_KEYS: ReadonlySet<string> = new Set([
    K.CHANNEL_ID,
    K.AFK_CHANNEL_ID,
    K.SYSTEM_CHANNEL_ID,
    K.RULES_CHANNEL_ID,
    K.PUBLIC_UPDATES_CHANNEL_ID,
    K.WIDGET_CHANNEL_ID,
])

/** Constants SystemChannelFlags' bits, in order, as the changes they are worded as. */
const SYSTEM_FLAG_KEYS = [
    K.JOIN_NOTIFICATIONS,
    K.PREMIUM_SUBSCRIPTIONS,
    K.REMINDER_NOTIFICATIONS,
    K.JOIN_NOTIFICATION_REPLIES,
]

/** GuildSettingsAuditLogStore: the entry's reason and extra info as changes, around its own. */
function rawChanges(entry: AuditLogEntry): AuditLogChange[] {
    const { options, action_type: action } = entry
    const added = (key: string, value: unknown) => ({ key, new_value: value })
    return [
        ...(entry.reason ? [added(K.REASON, entry.reason)] : []),
        ...(entry.changes ?? []),
        ...(action === A.MEMBER_PRUNE
            ? [added(K.PRUNE_DELETE_DAYS, options?.delete_member_days ?? 1)]
            : []),
        ...(action === A.AUTO_MODERATION_BLOCK_MESSAGE &&
        options?.auto_moderation_rule_name
            ? [added(K.TRIGGERED_RULE_NAME, options.auto_moderation_rule_name)]
            : []),
        ...(action === A.VOICE_CHANNEL_STATUS_CREATE && options?.status
            ? [added(K.STATUS, options.status)]
            : []),
    ]
}

/** Returns the permission bits that came and went between two bit strings. */
function permissionDiff({ oldValue, newValue }: AuditChange) {
    const before = BigInt(typeof oldValue === 'string' ? oldValue : 0)
    const after = BigInt(typeof newValue === 'string' ? newValue : 0)
    return { added: after & ~before, removed: before & ~after }
}

/** A role's `permissions`, or an overwrite's `allow` or `deny`, as what was granted, denied or reset. */
function transformPermissions(
    change: AuditChange,
    target: AuditLogTarget,
): AuditChange[] {
    const { added, removed } = permissionDiff(change)
    const onChannel = target === 'channel' || target === 'overwrite'
    const list = (key: string, bits: bigint) =>
        bits
            ? [
                  {
                      ...change,
                      key,
                      oldValue: null,
                      newValue: permissionNames(bits, onChannel),
                  },
              ]
            : []
    return change.key === K.PERMISSIONS
        ? [
              ...list(K.PERMISSIONS_GRANTED, added),
              ...list(K.PERMISSIONS_DENIED, removed),
          ]
        : [...list(change.key, added), ...list(K.PERMISSIONS_RESET, removed)]
}

/** The switches of `system_channel_flags` that flipped. A set bit turns its messages off. */
function transformSystemFlags({ oldValue, newValue }: AuditChange) {
    return SYSTEM_FLAG_KEYS.flatMap((key, index) => {
        const bit = 1 << index
        const was = !(Number(oldValue) & bit)
        const is = !(Number(newValue) & bit)
        return was === is
            ? []
            : [{ key, oldValue: String(was), newValue: String(is) }]
    })
}

/** transformLogs' rewrites of single values: ids to names, numbers to the units they are shown in. */
function formatter(
    key: string,
    context: AuditLogContext,
): ((value: unknown) => unknown) | undefined {
    if (CHANNEL_KEYS.has(key))
        return id => channelLabel(context, String(id)) ?? id
    switch (key) {
        case K.OWNER_ID:
            return id => context.user(String(id)) ?? id
        case K.AFK_TIMEOUT:
            return seconds => Number(seconds) / SECONDS_PER_MINUTE
        case K.BITRATE:
            return bits => Number(bits) / BITS_PER_KILOBIT
        case K.COLOR:
            return color =>
                `#${Number(color).toString(HEX_RADIX).padStart(HEX_DIGITS, '0').toUpperCase()}`
        case K.MAX_AGE:
            return age =>
                maxAgeOptions().find(option => option.seconds === age)?.label ??
                age
        case K.PREFERRED_LOCALE:
            return code =>
                LANGUAGES.find(language => language.code === code)?.name ?? code
        case K.VIDEO_QUALITY_MODE:
            return videoQualityName
        case K.COMMUNICATION_DISABLED_UNTIL:
            return date => calendarTimestamp(new Date(String(date)))
        case K.SCHEDULED_START_TIME:
        case K.SCHEDULED_END_TIME:
            return date =>
                formatTimestamp(Date.parse(String(date)) / 1000, 'F') ?? date
        default:
            return undefined
    }
}

/** A command permission override: who it is for, and whether it was granted, denied or removed. */
function commandChange(
    change: AuditChange,
    context: AuditLogContext,
): AuditChange {
    const value = (change.newValue ?? change.oldValue) as
        | { id: string; type: number }
        | undefined
    if (!value) return change
    const { id, type } = value
    const subtarget =
        type === CommandPermissionType.ROLE
            ? context.roles[id]?.name
            : type === CommandPermissionType.USER
              ? context.user(id)
              : type === CommandPermissionType.CHANNEL
                ? // The id one below the server's stands for every channel.
                  BigInt(id) === BigInt(context.guildId) - 1n
                    ? t('serverSettings.auditLog.value.allChannels')
                    : channelLabel(context, id)
                : undefined
    return { ...change, subtarget: subtarget ?? id }
}

/** The role or member an overwrite entry's permissions are for. */
function overwriteSubtarget(
    entry: AuditLogEntry,
    context: AuditLogContext,
): string | undefined {
    const { id = '', type, role_name } = entry.options ?? {}
    if (type === String(OverwriteType.ROLE))
        return role_name ?? context.roles[id]?.name ?? id
    if (type === String(OverwriteType.MEMBER)) return context.user(id) ?? id
    return undefined
}

function transform(
    change: AuditChange,
    entry: AuditLogEntry,
    context: AuditLogContext,
): AuditChange[] {
    const target = auditLogTarget(entry.action_type)
    if (target === 'command') return [commandChange(change, context)]
    switch (change.key) {
        case K.PERMISSIONS:
        case K.PERMISSIONS_GRANTED:
        case K.PERMISSIONS_DENIED:
            return transformPermissions(change, target)
        case K.SYSTEM_CHANNEL_FLAGS:
            return transformSystemFlags(change)
        case K.AVAILABLE_TAGS:
        case K.APPLIED_TAGS:
            return transformTags(change, entry.target_id ?? '', context)
        case K.TYPE:
            return target === 'channel'
                ? [mapValues(change, channelTypeName)]
                : [change]
        case K.ROLE_IDS:
            return [
                mapValues(change, ids =>
                    (ids as string[]).map(id => context.roles[id]?.name ?? id),
                ),
            ]
    }
    if (target === 'automodRule') return [transformAutomod(change, context)]
    const format = formatter(change.key, context)
    if (!format) return [change]
    const never = change.key === K.MAX_AGE && change.newValue === 0
    return [{ ...mapValues(change, format), never }]
}

/** transformLogs and checkChangesToRender: the changes of an entry that are shown, ready to word. */
export function auditChanges(
    entry: AuditLogEntry,
    context: AuditLogContext,
): AuditChange[] {
    const reasonOnly =
        actionKind(entry.action_type) === 'delete' &&
        !DETAILED_DELETES.has(entry.action_type)
    const hidden = HIDDEN[auditLogTarget(entry.action_type)]
    const subtarget = overwriteSubtarget(entry, context)
    return rawChanges(entry)
        .flatMap(({ key, old_value, new_value }) =>
            transform(
                { key, oldValue: old_value, newValue: new_value, subtarget },
                entry,
                context,
            ),
        )
        .filter(change =>
            reasonOnly
                ? change.key === K.REASON
                : !hidden?.includes(change.key),
        )
}
