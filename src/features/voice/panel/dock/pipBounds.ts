/** The vertical bounds of the PIP, in dp from the screen's edges. */
export interface PipBounds {
    /** The screen's height. */
    height: number
    /** The PIP's least distance from the screen's top. */
    pipTop: number
    /** What takes the screen's bottom while no keyboard is open: the tab bar or the system's inset. */
    pipFloor: number
    /** The PIP's distance above the floor or the keyboard, the composer's height included over a chat. */
    pipClearance: number
}

/**
 * Returns the lowest the PIP's bottom edge goes, from the screen's top, over a keyboard of `keyboard` height
 * (usePIPAvoidanceSpecs, getAdjustedBottomOffsets). A PIP too tall for what the keyboard leaves keeps to the top.
 */
export function pipBottom(
    { height, pipTop, pipFloor, pipClearance }: PipBounds,
    keyboard: number,
    pipHeight: number,
): number {
    'worklet'
    return Math.max(
        height - Math.max(pipFloor, keyboard) - pipClearance,
        pipTop + pipHeight,
    )
}
