import { ChannelType } from '../../../core/discord/channelType'
import { OverwriteType, Permission } from '../../../core/discord/permissions'
import type { PermissionOverwrite } from '../../../core/discord/permissions'

/** PermissionUtils.DENY, PASSTHROUGH and ALLOW: an override's three states. */
export const OverrideState = {
    DENY: 'deny',
    PASSTHROUGH: 'passthrough',
    ALLOW: 'allow',
} as const
export type OverrideState = (typeof OverrideState)[keyof typeof OverrideState]

/** The fields of a channel the overwrite helpers read. */
interface Channel {
    type: number
    guild_id?: string
    permission_overwrites?: PermissionOverwrite[]
}

/** ChannelRecord.accessPermissions: what makes a channel visible, View Channel and, for voice, Connect. */
export const accessPermissionsOf = (type: number): bigint =>
    type === ChannelType.GUILD_VOICE || type === ChannelType.GUILD_STAGE_VOICE
        ? Permission.VIEW_CHANNEL | Permission.CONNECT
        : Permission.VIEW_CHANNEL

/** PermissionUtils.makeEveryoneOverwrite, and an empty overwrite for anyone. */
export const emptyOverwrite = (
    id: string,
    type: number,
): PermissionOverwrite => ({ id, type, allow: '0', deny: '0' })

/** The channel's overwrite for `id`, or an empty one. */
export const overwriteOf = (
    channel: Channel,
    id: string,
    type: number,
): PermissionOverwrite =>
    channel.permission_overwrites?.find(overwrite => overwrite.id === id) ??
    emptyOverwrite(id, type)

const has = (bits: string, flag: bigint) => (BigInt(bits) & flag) === flag

/** ChannelSettingsPermissionsOverrides' getPermissionValue: whether the overwrite allows, denies or passes `bit`. */
export function stateOf(
    overwrite: PermissionOverwrite,
    bit: bigint,
): OverrideState {
    if (has(overwrite.allow, bit)) return OverrideState.ALLOW
    if (has(overwrite.deny, bit)) return OverrideState.DENY
    return OverrideState.PASSTHROUGH
}

/** ChannelSettingsPermissionsOverrides' handleChange: the overwrite with `bit` set to `state`. */
export function withState(
    overwrite: PermissionOverwrite,
    bit: bigint,
    state: OverrideState,
): PermissionOverwrite {
    const allow = BigInt(overwrite.allow) & ~bit
    const deny = BigInt(overwrite.deny) & ~bit
    return {
        ...overwrite,
        allow: String(state === OverrideState.ALLOW ? allow | bit : allow),
        deny: String(state === OverrideState.DENY ? deny | bit : deny),
    }
}

/** Whether two overwrites allow and deny the same bits. */
export const sameOverwrite = (a: PermissionOverwrite, b: PermissionOverwrite) =>
    BigInt(a.allow) === BigInt(b.allow) && BigInt(a.deny) === BigInt(b.deny)

/** ChannelPermissionsUtils.isPrivateGuildChannel: @everyone is denied the channel's access permissions. */
export function isPrivateChannel(channel: Channel): boolean {
    const guildId = channel.guild_id
    if (guildId === undefined) return false
    const everyone = channel.permission_overwrites?.find(
        overwrite => overwrite.id === guildId,
    )
    return (
        everyone !== undefined &&
        has(everyone.deny, accessPermissionsOf(channel.type))
    )
}

/** ChannelPermissionsUtils.flipEveryonePermission: @everyone's overwrite, denying access when `makePrivate`. */
export function everyoneAccess(
    channel: Channel & { guild_id: string },
    makePrivate: boolean,
): PermissionOverwrite {
    const access = accessPermissionsOf(channel.type)
    const everyone = overwriteOf(channel, channel.guild_id, OverwriteType.ROLE)
    const deny = BigInt(everyone.deny) & ~access
    return {
        ...everyone,
        allow: String(BigInt(everyone.allow) & ~access),
        deny: String(makePrivate ? deny | access : deny),
    }
}

/**
 * ChannelUtils.permissionOverwriteForRole and ForUser: an overwrite that allows the channel's access permissions.
 * Ours keeps the other bits of an overwrite already there, where the reference replaces it.
 */
export function grantAccess(
    channel: Channel,
    id: string,
    type: number,
): PermissionOverwrite {
    const access = accessPermissionsOf(channel.type)
    const overwrite = overwriteOf(channel, id, type)
    return {
        ...overwrite,
        allow: String(BigInt(overwrite.allow) | access),
        deny: String(BigInt(overwrite.deny) & ~access),
    }
}

/**
 * ChannelUtils.permissionOverwritesForRoles and allowChannelAccess, for a private channel to create: denies @everyone
 * and allows the picked roles and members. A new category covers Connect too, for the voice channels synced to it.
 */
export function newPrivateOverwrites(
    guildId: string,
    type: number,
    roleIds: string[],
    userIds: string[],
): PermissionOverwrite[] {
    const access = String(
        type === ChannelType.GUILD_CATEGORY
            ? Permission.VIEW_CHANNEL | Permission.CONNECT
            : accessPermissionsOf(type),
    )
    const allowed = (id: string, kind: number) => ({
        id,
        type: kind,
        allow: access,
        deny: '0',
    })
    return [
        { id: guildId, type: OverwriteType.ROLE, allow: '0', deny: access },
        ...roleIds.map(id => allowed(id, OverwriteType.ROLE)),
        ...userIds.map(id => allowed(id, OverwriteType.MEMBER)),
    ]
}

/** Whether the channel's overwrite for `id` allows its access permissions (getExistingRoles, getExistingMembers). */
export const hasAccess = (channel: Channel, id: string): boolean => {
    const overwrite = channel.permission_overwrites?.find(
        item => item.id === id,
    )
    return (
        overwrite !== undefined &&
        has(overwrite.allow, accessPermissionsOf(channel.type))
    )
}
