import { useListDrag } from '../shared/useListDrag'
import { ROLE_ROW_HEIGHT, useRoleDrag } from './rolesDragState'
import type { Role } from '../../../stores/guilds'
import type { RoleDrag } from './rolesDragState'
import type { MovableRange } from './rolesOrder'

/** Runs the drag of the roles' handles: only the roles in `range` move, and only within it. */
export function useRolesDrag({
    roles,
    range,
    onDrop,
}: {
    roles: Role[]
    range: MovableRange | null
    onDrop: (from: number, to: number) => void
}) {
    return useListDrag<Role, RoleDrag>({
        store: useRoleDrag,
        rowHeight: ROLE_ROW_HEIGHT,
        pick: index => {
            const role = roles[index]
            if (!role || !range || index < range.lo || index > range.hi)
                return null
            return {
                roleId: role.id,
                from: index,
                over: index,
                dropping: false,
            }
        },
        overFor: slot =>
            range ? Math.min(range.hi, Math.max(range.lo, slot)) : slot,
        onDrop: state => onDrop(state.from, state.over),
    })
}
