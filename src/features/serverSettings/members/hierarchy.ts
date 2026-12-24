import type { Guild } from '../../../stores/guilds'

/** The position of the highest of `roleIds` (@everyone is 0). */
const highestPosition = (guild: Guild, roleIds: string[]) =>
    Math.max(0, ...roleIds.map(id => guild.roles[id]?.position ?? 0))

/**
 * The role hierarchy: the owner manages everyone, others only members whose highest role is below their own,
 * never themselves or the owner.
 */
export function canManageMember(
    guild: Guild,
    userId: string,
    targetId: string,
    targetRoles: string[],
): boolean {
    if (guild.ownerId === userId) return true
    if (targetId === guild.ownerId || targetId === userId) return false
    return (
        highestPosition(guild, guild.myRoles) >
        highestPosition(guild, targetRoles)
    )
}

/** The guild's roles but @everyone, highest first. */
export function guildRoles(guild: Guild) {
    return Object.values(guild.roles)
        .filter(role => role.id !== guild.id)
        .sort((a, b) => (b.position ?? 0) - (a.position ?? 0))
}

/** The roles the user may give or take: all for the owner, otherwise those below their highest role. */
export function assignableRoles(guild: Guild, userId: string) {
    const mine = highestPosition(guild, guild.myRoles)
    return guildRoles(guild).filter(
        role => guild.ownerId === userId || (role.position ?? 0) < mine,
    )
}
