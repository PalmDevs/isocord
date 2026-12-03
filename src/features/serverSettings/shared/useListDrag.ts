import { useRef } from 'react'
import { usePanGesture } from 'react-native-gesture-handler'
import {
    useAnimatedReaction,
    useFrameCallback,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { GUILDS_DRAG_SPRING } from '../../../design/tokens/motion'
import type { FlashListRef } from '@shopify/flash-list'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import type { StoreApi, UseBoundStore } from 'zustand'
import type { ListDrag } from './listDrag'

/** How long a handle is held before the row is picked up. */
const LONG_PRESS_MS = 200
/** The speed a drag scrolls the list at, held at its very edge. */
const PUSH_SCROLL_SPEED = 800
/** The strip at the right edge of the list where a touch can pick a row up: the handle's column. */
const HANDLE_ZONE = 72

/**
 * Runs the long-press drag of a list's handles, as useGuildsBarDrag does for the servers: the pan gesture, edge
 * scrolling, and the drop. Every row is `rowHeight` tall. `pick` starts the drag of the row at an index, or
 * refuses it. `overFor` turns the slot under the finger into the slot the row would land in. `onDrop` gets the
 * drag once the row has landed.
 */
export function useListDrag<T, S extends ListDrag>({
    store,
    rowHeight,
    pick,
    overFor,
    onDrop,
}: {
    store: UseBoundStore<StoreApi<S | null>>
    rowHeight: number
    pick: (index: number) => S | null
    overFor: (slot: number, state: S) => number
    onDrop: (state: S) => void
}) {
    const listRef = useRef<FlashListRef<T>>(null)
    const scroll = useSharedValue(0)
    const viewport = useSharedValue(0)
    const content = useSharedValue(0)
    /** The height of the list's header, above the first row. */
    const top = useSharedValue(0)
    /** The finger in the list's own coordinates, and the preview's top. */
    const finger = useSharedValue(0)
    const previewY = useSharedValue(0)
    const active = useSharedValue(false)
    /** From pick up to landing: a drop in flight is not picked up again. */
    const busy = useSharedValue(false)
    /** Where the preview flies to when let go. */
    const dropAt = useSharedValue<number | null>(null)

    const latest = useRef({ pick, overFor, onDrop })
    latest.current = { pick, overFor, onDrop }

    const begin = (index: number) => {
        const state = latest.current.pick(index)
        if (!state) {
            active.set(false)
            busy.set(false)
            return
        }
        store.setState(state, true)
        pushScroll.setActive(true)
    }
    const move = (y: number) => {
        const state = store.getState()
        if (!state || state.dropping) return
        const over = latest.current.overFor(
            Math.floor((y - top.get()) / rowHeight),
            state,
        )
        if (over !== state.over) store.setState({ ...state, over }, true)
    }
    // Let go: the preview flies into the slot it is over.
    const end = () => {
        pushScroll.setActive(false)
        const state = store.getState()
        if (!state || state.dropping) return
        const at = state.over * rowHeight + top.get() - scroll.get()
        store.setState({ ...state, dropping: true }, true)
        dropAt.set(at)
        previewY.set(withSpring(at, GUILDS_DRAG_SPRING))
    }
    // The preview landed: the list takes the new order, laid out as it is drawn, so nothing moves.
    const land = () => {
        const state = store.getState()
        if (!state?.dropping) return
        latest.current.onDrop(state)
        store.setState(null, true)
        busy.set(false)
    }
    // The drag spring is overdamped and takes seconds to settle completely; within a pixel it has landed.
    useAnimatedReaction(
        () => {
            const at = dropAt.get()
            return at !== null && Math.abs(previewY.get() - at) < 1
        },
        (landed, was) => {
            if (landed && !was) scheduleOnRN(land)
        },
    )

    const scrollList = (offset: number) =>
        listRef.current?.scrollToOffset({ offset, animated: false })
    // Held within a row of either end of the list, a drag scrolls it.
    const pushScroll = useFrameCallback(({ timeSincePreviousFrame }) => {
        if (!active.get() || !timeSincePreviousFrame) return
        const y = finger.get()
        const push =
            y < rowHeight
                ? -Math.min((rowHeight - y) / rowHeight, 1)
                : y > viewport.get() - rowHeight
                  ? Math.min((y - (viewport.get() - rowHeight)) / rowHeight, 1)
                  : 0
        if (push === 0) return
        const offset = Math.min(
            Math.max(0, content.get() - viewport.get()),
            Math.max(
                0,
                scroll.get() +
                    (timeSincePreviousFrame / 1000) * PUSH_SCROLL_SPEED * push,
            ),
        )
        if (offset === scroll.get()) return
        scroll.set(offset)
        scheduleOnRN(scrollList, offset)
        scheduleOnRN(move, y + offset)
    }, false)

    const pan = usePanGesture({
        activateAfterLongPress: LONG_PRESS_MS,
        hitSlop: { right: 0, width: HANDLE_ZONE },
        onActivate: event => {
            'worklet'
            const index = Math.floor(
                (event.y + scroll.get() - top.get()) / rowHeight,
            )
            if (busy.get() || index < 0) return
            busy.set(true)
            active.set(true)
            dropAt.set(null)
            finger.set(event.y)
            previewY.set(index * rowHeight + top.get() - scroll.get())
            scheduleOnRN(begin, index)
        },
        onUpdate: event => {
            'worklet'
            if (!active.get()) return
            previewY.set(previewY.get() + (event.y - finger.get()))
            finger.set(event.y)
            scheduleOnRN(move, event.y + scroll.get())
        },
        onFinalize: () => {
            'worklet'
            if (!active.get()) return
            active.set(false)
            scheduleOnRN(end)
        },
    })

    // The scroll we push is already known; the list's own reports only follow a finger or a fling.
    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (!active.get()) scroll.set(event.nativeEvent.contentOffset.y)
    }
    return { listRef, pan, previewY, viewport, content, top, onScroll }
}
