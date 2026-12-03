import { OverwriteType, Permission } from '../../../core/discord/permissions'
import { sortRoles } from '../../serverSettings/roles/rolesOrder'
import { hasAccess } from './overwrites'
import type { Guild, Role } from '../../../stores/guilds'
import type { GuildChannel } from './useOverwriteChannel'

export interface AccessRole {
    role: Role
    /** ChannelPermissionsConstants.RowType.ADMINISTRATOR: sees every channel, so it can't be removed. */
    admin: boolean
}

const isAdmin = (role: Role) =>
    (BigInt(role.permissions) & Permission.ADMINISTRATOR) !== 0n

/**
 * ChannelPermissionsUtils.getExistingRolesRows: the administrator roles first, then the roles whose overwrite
 * gives access, highest first. @everyone is left out.
 */
export function accessRoles(guild: Guild, channel: GuildChannel): AccessRole[] {
    return sortRoles(guild)
        .filter(role => isAdmin(role) || hasAccess(channel, role.id))
        .map(role => ({ role, admin: isAdmin(role) }))
        .sort((a, b) => Number(b.admin) - Number(a.admin))
}

/** getExistingMembersRows without the owner, who always has access: the members whose overwrite gives it. */
export function accessMemberIds(guild: Guild, channel: GuildChannel): string[] {
    return (channel.permission_overwrites ?? [])
        .filter(
            overwrite =>
                overwrite.type === OverwriteType.MEMBER &&
                overwrite.id !== guild.ownerId &&
                hasAccess(channel, overwrite.id),
        )
        .map(overwrite => overwrite.id)
}

/** The ids of the members with an overwrite of any kind, for the Advanced View. */
export const memberOverwriteIds = (channel: GuildChannel): string[] =>
    (channel.permission_overwrites ?? [])
        .filter(overwrite => overwrite.type === OverwriteType.MEMBER)
        .map(overwrite => overwrite.id)

/** isEveryoneRole and the roles with an overwrite, highest first, @everyone last (RoleOverwrites). */
export function overwriteRoles(guild: Guild, channel: GuildChannel): Role[] {
    const ids = new Set(
        (channel.permission_overwrites ?? [])
            .filter(overwrite => overwrite.type === OverwriteType.ROLE)
            .map(overwrite => overwrite.id),
    )
    const everyone = guild.roles[guild.id]
    return [
        ...sortRoles(guild).filter(role => ids.has(role.id)),
        ...(everyone ? [everyone] : []),
    ]
}
