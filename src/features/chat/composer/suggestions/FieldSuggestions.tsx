import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../../../core/react'
import { useRevealScroll } from '../../../../design/components/layout/RevealScrollView'
import { autoVertical } from '../../../../design/components/overlays/Popover'
import { ensureExpressionData } from '../../../expressions'
import {
    AutocompleteBox,
    SuggestionList,
    useSuggestionRows,
} from './SuggestionList'
import { useRevealField } from './useRevealField'
import type { ReactNode } from 'react'
import type { HostInstance } from 'react-native'
import type { Item, Suggestion } from './search'

type Side = 'above' | 'below'

/** The cursor's line in a field, in dp from the field's top. */
export interface CaretLine {
    top: number
    bottom: number
}

/**
 * Returns the side of the field at `ref`, or of its `caretLine`, a list `height` tall fits on, within the visible
 * part of the RevealScrollView it is in, or else between the status bar and the keyboard. Picked as a context menu's
 * is (autoVertical) each time the list opens, the keyboard moves or the caret changes line, then kept so it does not
 * jump while typing.
 */
function useSide(
    height: number,
    gap: number,
    caretLine: CaretLine | undefined,
) {
    const ref = useRef<HostInstance>(null)
    const page = useRevealScroll()
    const screen = useWindowDimensions()
    const { top } = useSafeAreaInsets()
    const keyboard = useKeyboardState(state =>
        state.isVisible ? state.height : 0,
    )
    const [side, setSide] = useState<Side>('below')
    const open = height > 0
    // biome-ignore lint/correctness/useExhaustiveDependencies: `height` is read when the list opens, not as it changes
    useEffect(() => {
        if (!open) return
        const measure = (upper: number, lower: number) =>
            ref.current?.measureInWindow((_x, y, _width, fieldHeight) => {
                const spaceAbove = y + (caretLine?.top ?? 0) - upper - gap
                const spaceBelow =
                    lower - (y + (caretLine?.bottom ?? fieldHeight)) - gap
                setSide(autoVertical(spaceAbove, spaceBelow, height))
            })
        if (page) page.bounds(measure)
        else measure(top, screen.height - keyboard)
    }, [open, keyboard, screen.height, top, gap, caretLine?.top, page])
    return { ref, side }
}

/**
 * Floats a field's autocomplete under or over it, wherever it fits: `:emoji`, `@` mentions and `#` channels, as the
 * message field's (Suggestions), without stickers. `suggestion` is for `text`, and `onPick` replaces its range.
 * Isocord's own: the reference's other text fields have no autocomplete.
 * Its zIndex lifts it over the siblings that follow, so it must sit straight in their parent.
 * In a RevealScrollView, the focused field and its list are kept above the keyboard (useRevealField).
 */
export function FieldSuggestions({
    suggestion,
    text,
    onPick,
    caretLine,
    focused,
    children,
}: {
    suggestion: Suggestion | null
    text: string
    onPick: (item: Item) => void
    /** Floats the list by the cursor's line instead of the field. The field must start at the top of `children`. */
    caretLine?: CaretLine | null
    /** Whether the field has focus, so it is kept in view. */
    focused: boolean
    children: ReactNode
}) {
    const session = useSession()
    const { theme } = useUnistyles()
    useEffect(() => {
        void ensureExpressionData(session)
    }, [session])
    const typed = suggestion
        ? text.slice(suggestion.start, suggestion.end)
        : null
    // A field holds text only: no sticker can go in it.
    const { list, query, height } = useSuggestionRows(
        suggestion && { ...suggestion, stickers: undefined },
        typed,
    )
    const line = caretLine ?? undefined
    const { ref, side } = useSide(height, theme.space.PX_8, line)
    const mobile = theme.modules.mobile
    const extent =
        height > 0
            ? theme.space.PX_8 +
              height +
              mobile.CHAT_INPUT_FLOATING_ACCESSORY_TOP_BORDER_WIDTH +
              mobile.CHAT_INPUT_FLOATING_ACCESSORY_BORDER_WIDTH
            : 0
    useRevealField({ ref, active: focused, caretLine: line, side, extent })
    return (
        <View ref={ref} collapsable={false} style={styles.wrapper}>
            {children}
            <View
                pointerEvents="box-none"
                style={line ? styles.atCaret(side, line) : styles.float(side)}
            >
                <AutocompleteBox
                    height={height}
                    pin={side === 'below' ? 'top' : 'bottom'}
                >
                    {list && (
                        <SuggestionList
                            list={list}
                            query={query}
                            stickers={[]}
                            onPick={onPick}
                        />
                    )}
                </AutocompleteBox>
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // Above the siblings after it, which the list overlaps.
    wrapper: { zIndex: 1 },
    // Grows away from the field from the edge next to it.
    float: (side: Side) => ({
        position: 'absolute',
        left: 0,
        right: 0,
        ...(side === 'below'
            ? { top: '100%', marginTop: theme.space.PX_8 }
            : { bottom: '100%', marginBottom: theme.space.PX_8 }),
    }),
    // A line with no height at the caret's edge, which the list grows away from.
    atCaret: (side: Side, line: CaretLine) => ({
        position: 'absolute',
        left: 0,
        right: 0,
        height: 0,
        top:
            side === 'below'
                ? line.bottom + theme.space.PX_8
                : line.top - theme.space.PX_8,
        justifyContent: side === 'below' ? 'flex-start' : 'flex-end',
    }),
}))
