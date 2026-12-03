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
import { RoleRow } from './RoleRow'
import { ROLE_ROW_HEIGHT, useRoleDrag } from './rolesDragState'
import { useRolesDrag } from './useRolesDrag'
import type { ReactNode } from 'react'
import type { Role } from '../../../stores/guilds'
import type { MovableRange } from './rolesOrder'

/**
 * A row of the list with its drag look: it makes room for the held role by moving a row over, springing like
 * GuildsBarAnimatedItemWrapper's layout transition. When the drag ends the list is laid out as it was drawn,
 * so the row goes straight back to rest instead of springing.
 */
function DragSlot({ index, children }: { index: number; children: ReactNode }) {
    const shift = useRoleDrag(state =>
        state ? shiftOf(state.from, state.over, index) : 0,
    )
    const held = useRoleDrag(state => state?.from === index)
    const offset = useSharedValue(0)
    useEffect(() => {
        const to = shift * ROLE_ROW_HEIGHT
        offset.set(
            useRoleDrag.getState()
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

/** GuildsBarDragPreview: the held role under the finger, then flying into its slot. Always mounted. */
function DragPreview({
    roles,
    y,
}: {
    roles: Role[]
    y: ReturnType<typeof useSharedValue<number>>
}) {
    const roleId = useRoleDrag(state => state?.roleId)
    const role = roles.find(item => item.id === roleId)
    const style = useAnimatedStyle(() => ({
        transform: [{ translateY: y.get() }],
    }))
    return (
        <Animated.View pointerEvents="none" style={[styles.preview, style]}>
            {role && <RoleRow role={role} movable />}
        </Animated.View>
    )
}

/**
 * GuildSettingsRoles' list: `header`, then the roles by position as one group. One FlashList, whose handles drag
 * a role to a new slot, as the servers bar does. Ours: no Reorder mode, a held handle drags at once.
 */
export function RolesList({
    roles,
    range,
    highest,
    counts,
    header,
    onOpen,
    onDrop,
}: {
    /** The roles shown, highest first, without @everyone. */
    roles: Role[]
    range: MovableRange | null
    /** The position of the user's highest role: roles below it can be edited. */
    highest: number
    counts: Record<string, number> | undefined
    header: ReactNode
    /** Opens a role's editor. */
    onOpen: (roleId: string) => void
    onDrop: (from: number, to: number) => void
}) {
    const idle = useRoleDrag(state => state === null)
    const { listRef, pan, previewY, viewport, content, top, onScroll } =
        useRolesDrag({ roles, range, onDrop })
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
                    data={roles}
                    extraData={counts}
                    keyExtractor={role => role.id}
                    scrollEnabled={idle}
                    onScroll={onScroll}
                    scrollEventThrottle={16}
                    keyboardShouldPersistTaps="handled"
                    onContentSizeChange={(_, height) => content.set(height)}
                    ListHeaderComponent={
                        <View
                            onLayout={event =>
                                top.set(event.nativeEvent.layout.height)
                            }
                        >
                            {header}
                        </View>
                    }
                    renderItem={({ item, index }) => (
                        <DragSlot index={index}>
                            <RoleRow
                                role={item}
                                count={counts?.[item.id]}
                                movable={
                                    range !== null &&
                                    index >= range.lo &&
                                    index <= range.hi
                                }
                                start={index === 0}
                                end={index === roles.length - 1}
                                onPress={
                                    (item.position ?? 0) < highest
                                        ? () => onOpen(item.id)
                                        : undefined
                                }
                            />
                        </DragSlot>
                    )}
                    contentContainerStyle={styles.content}
                />
                <DragPreview roles={roles} y={previewY} />
            </View>
        </GestureDetector>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    list: { flex: 1 },
    content: { paddingBottom: runtime.insets.bottom + theme.space.PX_32 },
    held: { opacity: 0 },
    preview: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: ROLE_ROW_HEIGHT,
    },
}))
