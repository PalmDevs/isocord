import { createContext, useContext, useEffect } from 'react'
import type { ButtonTheme } from '../buttons/buttonTheme'

/** What the sheet host tells a sheet about its place in the stack. */
export interface SheetContextValue {
    /** True while the sheet should animate out. */
    closing: boolean
    /** Key of the sheet while it owns the Back preview. */
    backPreviewKey?: string
    /** Asks the host to close this sheet (`hideActionSheet(key)`). */
    close: () => void
    /** Tells the host the exit animation has finished, so it can drop the sheet. */
    onClosed: () => void
    /** Keeps the closing sheet until the returned function runs. Used through `useSheetExit`. */
    holdExit: () => () => void
    /** Button and surface tint theme for this sheet. */
    buttonTheme?: ButtonTheme
}

export const NOOP = () => {}

/** Provided by SheetLayer around every open sheet. Outside one a sheet cannot be closed. */
export const SheetContext = createContext<SheetContextValue>({
    closing: false,
    close: NOOP,
    onClosed: NOOP,
    holdExit: () => NOOP,
})

/** Holds the sheet while this component, which animates it out and calls `onClosed`, is mounted. */
export function useSheetExit(): void {
    const { holdExit } = useContext(SheetContext)
    useEffect(() => holdExit(), [holdExit])
}

/** Closes the sheet this component is rendered in. */
export function useCloseSheet(): () => void {
    return useContext(SheetContext).close
}
