/**
 * A drag of a list of equal rows, as guildsBarDragState's: the row picked up, its slot and the slot it is over.
 * `dropping` once let go, while the preview flies into its slot. The list takes the new order when it has landed.
 */
export interface ListDrag {
    from: number
    over: number
    dropping: boolean
}

/**
 * How many rows a row at `index` moves to make room while the row `from` is held over `over`: one up when the
 * held row passes it going down, one down when it passes it going up.
 */
export function shiftOf(from: number, over: number, index: number): number {
    if (from < index && index <= over) return -1
    if (over <= index && index < from) return 1
    return 0
}
