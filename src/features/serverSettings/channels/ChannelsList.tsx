import { FlashList } from '@shopify/flash-list'
import { useEffect } from 'react'
import { View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { GUILDS_TRANSITION_SPRING } from '../../../design/tokens/motion'
import { shiftOf } from '../shared/listDrag'
import { useListDrag } from '../shared/useListDrag'
import { ChannelRow } from './ChannelRow'
import { CHANNEL_ROW_HEIGHT, useChannelDrag } from './channelsDragState'
import { dragRows, nearestValidSlot } from './channelsOrder'
import type { ReactNode } from 'react'
import type { ChannelDrag } from './channelsDragState'
import type { ChannelSettingsRow } from './channelsOrder'

/** A row with its drag look: it moves a row over to make room for the held one, as RolesList's. */
function DragSlot({ index, children }: { index: number; children: ReactNode }) {
    const shift = useChannelDrag(state =>
        state ? shiftOf(state.from, state.over, index) : 0,
    )
    const held = useChannelDrag(state => state?.from === index)
    const offset = useSharedValue(0)
    useEffect(() => {
        const to = shift * CHANNEL_ROW_HEIGHT
        offset.set(
            useChannelDrag.getState()
                ? withSpring(to, GUILDS_TRANSITION_SPRING)
                : to,
        )
    }, [shift, offset])
    const style = useAnimatedStyle(() => ({
        transform: [{ translateY: offset.get() }],
    }))
    return (
        <Animated.View style={[style, held && styles.held]}>
            {children}
        </Animated.View>
    )
}

/** GuildsBarDragPreview: the held row under the finger, then flying into its slot. Always mounted. */
function DragPreview({ y }: { y: ReturnType<typeof useSharedValue<number>> }) {
    const row = useChannelDrag(state => state?.shown[state.from])
    const style = useAnimatedStyle(() => ({
        transform: [{ translateY: y.get() }],
    }))
    return (
        <Animated.View pointerEvents="none" style={[styles.preview, style]}>
            {row && <ChannelRow row={row} movable />}
        </Animated.View>
    )
}

/**
 * The channels as one card, as the servers bar: a held handle drags a channel into any category, or a category
 * with its channels. Drops the channel list would sort back are skipped for the nearest that holds.
 */
export function ChannelsList({
    rows,
    movable,
    onOpen,
    onDrop,
}: {
    rows: ChannelSettingsRow[]
    movable: boolean
    onOpen: (channelId: string) => void
    onDrop: (drag: ChannelDrag) => void
}) {
    // The drag's rows while one is held, so a held category's channels leave with it.
    const shown = useChannelDrag(state => state?.shown) ?? rows
    const { listRef, pan, previewY, viewport, content, top, onScroll } =
        useListDrag<ChannelSettingsRow, ChannelDrag>({
            store: useChannelDrag,
            rowHeight: CHANNEL_ROW_HEIGHT,
            pick: index => {
                const row = rows[index]
                if (!movable || !row) return null
                const drag = dragRows(rows, index)
                // A held category's channels below it leave the list, so it stays at its index.
                return {
                    rowId: row.id,
                    shown: drag,
                    from: index,
                    over: index,
                    dropping: false,
                }
            },
            overFor: (slot, state) =>
                nearestValidSlot(
                    rows,
                    state.shown,
                    state.from,
                    Math.min(state.shown.length - 1, Math.max(0, slot)),
                ),
            onDrop,
        })
    return (
        <GestureDetector gesture={pan}>
            <View
                style={styles.list}
                onLayout={event =>
                    viewport.set(event.nativeEvent.layout.height)
                }
            >
                <FlashList
                    ref={listRef}
                    data={shown}
                    keyExtractor={row => row.id}
                    scrollEnabled={shown === rows}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    onContentSizeChange={(_, height) => content.set(height)}
                    ListHeaderComponent={
                        <View
                            style={styles.header}
                            onLayout={event =>
                                top.set(event.nativeEvent.layout.height)
                            }
                        />
                    }
                    renderItem={({ item, index }) => (
                        <DragSlot index={index}>
                            <ChannelRow
                                row={item}
                                movable={movable}
                                start={index === 0}
                                end={index === shown.length - 1}
                                onPress={() => onOpen(item.id)}
                            />
                        </DragSlot>
                    )}
                    contentContainerStyle={styles.content}
                />
                <DragPreview y={previewY} />
            </View>
        </GestureDetector>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    list: { flex: 1 },
    header: { height: theme.space.PX_16 },
    content: { paddingBottom: runtime.insets.bottom + theme.space.PX_32 },
    held: { opacity: 0 },
    preview: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: CHANNEL_ROW_HEIGHT,
    },
}))
