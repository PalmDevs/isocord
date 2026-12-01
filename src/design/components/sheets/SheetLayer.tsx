import { useCallback, useEffect, useRef } from 'react'
import { StyleSheet as NativeStyleSheet, View } from 'react-native'
import { Dialog } from '../modals/Dialog'
import { useLayerPopoverOpen } from '../overlays/PopoverLayer'
import { ScopedThemeScope } from '../overlays/scopedTheme'
import { SheetContext } from './sheetContext'
import {
    hideActionSheet,
    removeActionSheet,
    removeClosingSheet,
} from './sheetStore'
import type { SheetEntry } from './sheetStore'

/**
 * Drops a closing sheet once nothing is mounted to animate it out. A sheet whose content went away (a deleted
 * message) draws nothing and never reports `onClosed`. Left open, it would hold Back for good.
 */
function useSheetExits(key: string, closing: boolean) {
    const exits = useRef(0)
    // Stable identity: the effects that hold the sheet depend on it.
    const holdExit = useCallback(() => {
        exits.current += 1
        return () => {
            exits.current -= 1
            if (exits.current === 0) removeClosingSheet(key)
        }
    }, [key])
    // Runs after the effects of the sheet's content, which hold it.
    useEffect(() => {
        if (closing && exits.current === 0) removeClosingSheet(key)
    }, [key, closing])
    return holdExit
}

/** Draws one open sheet. Rendered by ModalStack. Only the front sheet takes touches. */
export function SheetLayer({
    sheet,
    front,
}: {
    sheet: SheetEntry
    front: boolean
}) {
    const { key, closing, theme, buttonTheme } = sheet
    const popoverOpen = useLayerPopoverOpen()
    const holdExit = useSheetExits(key, closing)
    const content = (
        <SheetContext
            value={{
                closing,
                buttonTheme,
                backPreviewKey:
                    front && !closing && !popoverOpen ? key : undefined,
                close: () => hideActionSheet(key),
                onClosed: () => removeActionSheet(key),
                holdExit,
            }}
        >
            <View
                pointerEvents={front ? 'box-none' : 'none'}
                importantForAccessibility={
                    front ? 'auto' : 'no-hide-descendants'
                }
                // Open order, so the sheet keeps its place among alerts while it animates out.
                style={[NativeStyleSheet.absoluteFill, { zIndex: sheet.order }]}
            >
                <Dialog dialogKey={key} onDismiss={() => hideActionSheet(key)}>
                    {sheet.node}
                </Dialog>
            </View>
        </SheetContext>
    )
    return (
        <ScopedThemeScope
            name={theme}
            buttonTheme={buttonTheme}
            active={front && !closing}
        >
            {content}
        </ScopedThemeScope>
    )
}
