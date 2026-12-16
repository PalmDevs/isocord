import { useEffect, useRef, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../../../core/react'
import { autoVertical } from '../../../../design/components/overlays/Popover'
import { ensureExpressionData } from '../../../expressions'
import {
    AutocompleteBox,
    SuggestionList,
    useSuggestionRows,
} from './SuggestionList'
import type { ReactNode } from 'react'
import type { HostInstance } from 'react-native'
import type { Item, Suggestion } from './search'

type Side = 'above' | 'below'

/**
 * Returns the side of the field at `ref` a list `height` tall fits on, between the status bar and the keyboard.
 * Picked as a context menu's is (autoVertical) each time the list opens or the keyboard moves, then kept while it
 * is open so it does not jump while typing.
 */
function useSide(height: number, gap: number) {
    const ref = useRef<HostInstance>(null)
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
        ref.current?.measureInWindow((_x, y, _width, fieldHeight) => {
            const spaceAbove = y - top - gap
            const spaceBelow =
                screen.height - keyboard - (y + fieldHeight) - gap
            setSide(autoVertical(spaceAbove, spaceBelow, height))
        })
    }, [open, keyboard, screen.height, top, gap])
    return { ref, side }
}

/**
 * Floats a field's autocomplete under or over it, wherever it fits: `:emoji`, `@` mentions and `#` channels, as the
 * message field's (Suggestions), without stickers. `suggestion` is for `text`, and `onPick` replaces its range.
 * Isocord's own: the reference's other text fields have no autocomplete.
 * Its zIndex lifts it over the siblings that follow, so it must sit straight in their parent.
 */
export function FieldSuggestions({
    suggestion,
    text,
    onPick,
    children,
}: {
    suggestion: Suggestion | null
    text: string
    onPick: (item: Item) => void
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
    const { ref, side } = useSide(height, theme.space.PX_8)
    return (
        <View ref={ref} collapsable={false} style={styles.wrapper}>
            {children}
            <View pointerEvents="box-none" style={styles.float(side)}>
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
}))
