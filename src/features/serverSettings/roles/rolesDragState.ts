import { create } from 'zustand'
import type { ListDrag } from '../shared/listDrag'

/** The height of a role's row, which the drag lays out against. */
export const ROLE_ROW_HEIGHT = 64

/**
 * The drag on, as guildsBarDragState's: the role picked up, its slot and the slot it is over. `dropping` once let
 * go, while the preview flies into its slot. The list takes the new order when it has landed.
 */
export interface RoleDrag extends ListDrag {
    roleId: string
}

export const useRoleDrag = create<RoleDrag | null>(() => null)
