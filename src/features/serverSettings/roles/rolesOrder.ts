import type { Guild, Role } from '../../../stores/guilds'
import type { RolePosition } from '../../../stores/roleActions'

/** The slots of the list a user may move roles within: indexes `lo` to `hi` of the sorted roles. */
export interface MovableRange {
    lo: number
    hi: number
}

/**
 * The roles but @everyone, highest first (GuildSettingsRolesStore's sort). `pending` positions, sent but not yet
 * back from the gateway, take the place of the held ones.
 */
export function sortRoles(
    guild: Guild,
    pending?: RolePosition[] | null,
): Role[] {
    const moved = new Map(pending?.map(move => [move.id, move.position]))
    return Object.values(guild.roles)
        .filter(role => role.id !== guild.id)
        .map(role => {
            const position = moved.get(role.id)
            return position === undefined ? role : { ...role, position }
        })
        .sort(
            (a, b) =>
                (b.position ?? 0) - (a.position ?? 0) ||
                a.id.localeCompare(b.id),
        )
}

/**
 * The position of the user's highest role, which is Infinity for the owner: roles below it may be managed
 * (PermissionUtils.getHighestRole, isRoleHigher).
 */
export function highestPosition(guild: Guild, userId: string): number {
    if (guild.ownerId === userId) return Number.POSITIVE_INFINITY
    return Math.max(
        0,
        ...guild.myRoles.map(id => guild.roles[id]?.position ?? 0),
    )
}

/** The slots of `roles` that sit below `highest`, or null when there are none. */
export function movableRange(
    roles: Role[],
    highest: number,
): MovableRange | null {
    const lo = roles.findIndex(role => (role.position ?? 0) < highest)
    return lo < 0 ? null : { lo, hi: roles.length - 1 }
}

/**
 * The positions to PATCH after the role at `from` is dropped at `to`: the positions the range already holds,
 * handed out again in the new order. Roles whose position stays are left out.
 */
export function positionsAfterMove(
    roles: Role[],
    from: number,
    to: number,
): RolePosition[] {
    if (from === to) return []
    const order = [...roles]
    const [moved] = order.splice(from, 1)
    if (!moved) return []
    order.splice(to, 0, moved)
    const lo = Math.min(from, to)
    const hi = Math.max(from, to)
    const moves: RolePosition[] = []
    for (let index = lo; index <= hi; index++) {
        const role = order[index]
        const position = roles[index]?.position ?? 0
        if (role && (role.position ?? 0) !== position)
            moves.push({ id: role.id, position })
    }
    return moves
}

/** Whether the gateway has brought every `pending` position to the guild. */
export const hasLanded = (guild: Guild, pending: RolePosition[]) =>
    pending.every(move => guild.roles[move.id]?.position === move.position)
