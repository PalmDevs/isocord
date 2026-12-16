import { useEffect } from 'react'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { useUnistyles } from 'react-native-unistyles'
import { useRevealScroll } from '../../../../design/components/layout/RevealScrollView'
import type { RefObject } from 'react'
import type { HostInstance } from 'react-native'
import type { CaretLine } from './FieldSuggestions'

/**
 * Keeps a focused field in its RevealScrollView's visible part, above the keyboard: its caret line when it has one
 * (a field that grows with the page), else the whole field. An open list counts too, `extent` past the field on its
 * `side`, and holds the page still. Runs as the field gets focus, the caret changes line, the list opens or moves,
 * the keyboard opens or the page's content changes size. Isocord's own: the reference leaves it to the system.
 */
export function useRevealField({
    ref,
    active,
    caretLine,
    side,
    extent,
}: {
    ref: RefObject<HostInstance | null>
    active: boolean
    caretLine: CaretLine | undefined
    side: 'above' | 'below'
    extent: number
}) {
    const page = useRevealScroll()
    const { theme } = useUnistyles()
    const margin = theme.space.PX_8
    const keyboard = useKeyboardState(state =>
        state.isVisible ? state.height : 0,
    )
    const reveal = () =>
        ref.current?.measureInWindow((_x, y, _width, height) => {
            const top = y + (caretLine?.top ?? 0) - margin
            const bottom = y + (caretLine?.bottom ?? height) + margin
            page?.reveal(
                top - (side === 'above' ? extent : 0),
                bottom + (side === 'below' ? extent : 0),
                // The field's end wins over the list's far end.
                side === 'above' ? 'bottom' : 'top',
            )
        })
    // Each render, so the page re-runs the latest. The ref is the field's lasting identity.
    useEffect(() => {
        page?.follow(ref, active ? reveal : null)
    })
    useEffect(() => () => page?.follow(ref, null), [page, ref])
    // biome-ignore lint/correctness/useExhaustiveDependencies: `reveal` reads these; it changes every render
    useEffect(() => {
        if (active) reveal()
    }, [active, caretLine?.top, caretLine?.bottom, side, extent, keyboard])
    useEffect(() => {
        page?.hold(ref, extent > 0 ? (side === 'below' ? extent : 0) : null)
    }, [page, ref, side, extent])
    useEffect(() => () => page?.hold(ref, null), [page, ref])
}
