import { Endpoint } from '../core/api/paths'
import { useSession } from '../core/react'
import { guildsStore } from './guilds'
import { useCachedRequest } from './requestCache'
import type { Session } from '../core/session'
import type { Role } from './guilds'

/** A role's place in the list: the higher the position, the nearer the top. */
export interface RolePosition {
    id: string
    position: number
}

/** The fields of a role PATCH. */
export interface RoleEdit {
    name?: string
    /** Permission bitfield as a decimal string. */
    permissions?: string
    color?: number
    hoist?: boolean
    mentionable?: boolean
}

/** GuildSettingsRoleCreateModalActionCreators: POSTs a role. GUILD_ROLE_CREATE brings it to the store. */
export const createRole = (
    session: Session,
    guildId: string,
    name: string,
): Promise<Role> =>
    session.rest.post<Role>(Endpoint.guildRoles(guildId), { body: { name } })

/** Edits a role. GUILD_ROLE_UPDATE brings the result to the store. */
export const updateRole = (
    session: Session,
    guildId: string,
    roleId: string,
    edit: RoleEdit,
): Promise<Role> =>
    session.rest.patch<Role>(Endpoint.guildRole(guildId, roleId), {
        body: edit,
    })

/** Deletes a role. GUILD_ROLE_DELETE removes it from the store. */
export const deleteRole = (
    session: Session,
    guildId: string,
    roleId: string,
): Promise<void> => session.rest.delete(Endpoint.guildRole(guildId, roleId))

/** Returns the ids of a role's members, one page of them. */
export const fetchRoleMemberIds = (
    session: Session,
    guildId: string,
    roleId: string,
): Promise<string[]> =>
    session.rest.get<string[]>(Endpoint.roleMemberIds(guildId, roleId))

/** Returns each role's member count, by role id. */
export const fetchRoleMemberCounts = (
    session: Session,
    guildId: string,
): Promise<Record<string, number>> =>
    session.rest.get<Record<string, number>>(Endpoint.roleMemberCounts(guildId))

/** Adds members to a role. */
export const addRoleMembers = (
    session: Session,
    guildId: string,
    roleId: string,
    memberIds: string[],
): Promise<unknown> =>
    session.rest.patch(Endpoint.guildRoleMembers(guildId, roleId), {
        body: { member_ids: memberIds },
    })

/** Sets a member's roles (without @everyone): the roles left out are removed. */
export const setMemberRoles = (
    session: Session,
    guildId: string,
    userId: string,
    roles: string[],
): Promise<unknown> =>
    session.rest.patch(Endpoint.guildMember(guildId, userId), {
        body: { roles },
    })

/**
 * GuildSettingsRolesActionCreators' updateRoleSort and save: PATCHes the new positions. The roles take them at
 * once, as GUILD_ROLE_UPDATE does, and go back when the request fails, which then throws.
 */
export async function moveRoles(
    session: Session,
    guildId: string,
    moves: RolePosition[],
): Promise<void> {
    const roles = session.get(guildsStore).getState().guilds[guildId]?.roles
    if (!roles) return
    const emit = (role: Role, position: number | undefined) =>
        session.gateway.dispatch.emit('GUILD_ROLE_UPDATE', {
            guild_id: guildId,
            role: { ...role, position },
        })
    const moved = moves.flatMap(move => {
        const role = roles[move.id]
        return role ? [{ role, position: move.position }] : []
    })
    for (const { role, position } of moved) emit(role, position)
    try {
        await session.rest.patch(Endpoint.guildRoles(guildId), { body: moves })
    } catch (error) {
        for (const { role } of moved) emit(role, role.position)
        throw error
    }
}

/** The cache key of a role's member ids. */
export const roleMemberIdsKey = (roleId: string) => `roleMemberIds:${roleId}`

/** Returns each role's member count, held for the session and asked again on each mount. */
export function useRoleMemberCounts(
    guildId: string | undefined,
    onError: (error: unknown) => void,
): Record<string, number> | undefined {
    const session = useSession()
    return useCachedRequest(
        `roleMemberCounts:${guildId}`,
        () => fetchRoleMemberCounts(session, guildId ?? ''),
        { enabled: guildId !== undefined, onError },
    )
}
