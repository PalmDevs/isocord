import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { ScrollView, useWindowDimensions, View } from 'react-native'
import { useKeyboardState } from 'react-native-keyboard-controller'
import { StyleSheet } from 'react-native-unistyles'
import type {
    NativeScrollEvent,
    NativeSyntheticEvent,
    ScrollViewInstance,
    ScrollViewProps,
} from 'react-native'

/** Which end of a range stays in view when the range is taller than the view. */
export type KeepEdge = 'top' | 'bottom'

/** What a field in a RevealScrollView uses to keep itself above the keyboard. */
export interface RevealScroll {
    /** Calls `done` with the view's visible part in window coordinates: its frame, above the keyboard. */
    bounds(done: (top: number, bottom: number) => void): void
    /** Scrolls so `[top, bottom]` (window coordinates) shows. When it is taller, `keep` is the end that shows. */
    reveal(top: number, bottom: number, keep: KeepEdge): void
    /** Sets the focused field's reveal, run again when the content changes size. Null clears `owner`'s. */
    follow(owner: object, reveal: (() => void) | null): void
    /**
     * Holds the page still while `owner`'s floating list is open, with `room` more space under the content for a
     * list below its field. Null lets go.
     */
    hold(owner: object, room: number | null): void
}

const RevealContext = createContext<RevealScroll | null>(null)

/** The RevealScrollView a field is in, or null. */
export const useRevealScroll = () => useContext(RevealContext)

/**
 * Returns how far to scroll so `[top, bottom]` shows within `[viewTop, viewBottom]`, keeping its `keep` end when it
 * is taller.
 */
function scrollDelta(
    top: number,
    bottom: number,
    viewTop: number,
    viewBottom: number,
    keep: KeepEdge,
): number {
    if (bottom - top > viewBottom - viewTop)
        return keep === 'top' ? top - viewTop : bottom - viewBottom
    if (bottom > viewBottom) return bottom - viewBottom
    if (top < viewTop) return top - viewTop
    return 0
}

/**
 * A ScrollView its fields can scroll into view above the keyboard. While the keyboard covers its bottom, the content
 * gets that much space below it, so the last field can scroll up. Isocord's own: the reference's pages resize with
 * the window, which this edge-to-edge app's do not.
 */
export function RevealScrollView({
    scrollEnabled = true,
    onScroll,
    onContentSizeChange,
    children,
    ...props
}: ScrollViewProps) {
    const scroll = useRef<ScrollViewInstance>(null)
    const offset = useRef(0)
    const screen = useWindowDimensions()
    const keyboard = useKeyboardState(state =>
        state.isVisible ? state.height : 0,
    )
    // Read by the context's functions, which keep their identity.
    const keyboardTop = useRef(screen.height)
    keyboardTop.current = screen.height - keyboard
    const followed = useRef<{ owner: object; reveal: () => void } | null>(null)
    const [held, setHeld] = useState<{ owner: object; room: number } | null>(
        null,
    )
    const [overlap, setOverlap] = useState(0)
    useEffect(() => {
        scroll.current?.measureInWindow((_x, y, _width, height) =>
            setOverlap(Math.max(0, y + height - (screen.height - keyboard))),
        )
    }, [keyboard, screen.height])

    // A context value, which must keep its identity.
    const [api] = useState<RevealScroll>(() => {
        const bounds = (done: (top: number, bottom: number) => void) =>
            scroll.current?.measureInWindow((_x, y, _width, height) =>
                done(y, Math.min(y + height, keyboardTop.current)),
            )
        return {
            bounds,
            reveal: (top, bottom, keep) =>
                bounds((viewTop, viewBottom) => {
                    const delta = scrollDelta(
                        top,
                        bottom,
                        viewTop,
                        viewBottom,
                        keep,
                    )
                    if (delta !== 0)
                        scroll.current?.scrollTo({
                            y: Math.max(0, offset.current + delta),
                            animated: true,
                        })
                }),
            follow: (owner, reveal) => {
                if (reveal) followed.current = { owner, reveal }
                else if (followed.current?.owner === owner)
                    followed.current = null
            },
            hold: (owner, room) =>
                setHeld(current =>
                    room !== null
                        ? { owner, room }
                        : current?.owner === owner
                          ? null
                          : current,
                ),
        }
    })

    return (
        <RevealContext value={api}>
            <ScrollView
                ref={scroll}
                {...props}
                // An open list scrolls alone: a drag on it must not move the page.
                scrollEnabled={scrollEnabled && held === null}
                scrollEventThrottle={props.scrollEventThrottle ?? 16}
                onScroll={event => {
                    offset.current = event.nativeEvent.contentOffset.y
                    onScroll?.(event as NativeSyntheticEvent<NativeScrollEvent>)
                }}
                onContentSizeChange={(width, height) => {
                    followed.current?.reveal()
                    onContentSizeChange?.(width, height)
                }}
            >
                {children}
                <View style={styles.spacer(overlap + (held?.room ?? 0))} />
            </ScrollView>
        </RevealContext>
    )
}

const styles = StyleSheet.create({
    // Under the content: what the keyboard covers, and room for a held list.
    spacer: (height: number) => ({ height }),
})
