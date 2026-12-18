import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { StyleSheet } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import {
    INPUT_HEIGHT_TIMING,
    SLIDE_TIMING,
    SPRING_STANDARD,
} from '../../../design/tokens/motion'
import type { ComponentRef, ReactNode } from 'react'
import type { PressableProps, StyleProp, ViewStyle } from 'react-native'
import type { AnimatedStyle } from 'react-native-reanimated'

/**
 * The floating chat input of the reference (modules/chat_input/native, the "chatInputFloating" variation of
 * 2026-02-mobile-visual-refresh): its animation constants and the small pieces the composer builds it from.
 */

/**
 * A row above the card (suggestions, attachments, the media row), sprung open and shut like the typing indicator.
 * Its room grows from nothing to the row's height, so it rises from behind the card.
 * A height change while open springs to the new one.
 * While closing it keeps its last content, and unmounts when the spring ends.
 */
export function Reveal({
    open,
    children,
}: {
    open: boolean
    children: ReactNode
}) {
    const [mounted, setMounted] = useState(open)
    const [shown, setShown] = useState(children)
    if (open && !mounted) setMounted(true)
    if (open && shown !== children) setShown(children)
    // 0 until the first layout; kept afterwards so reopening springs at once.
    const height = useSharedValue(0)
    const progress = useSharedValue(0)

    useEffect(() => {
        if (!mounted) return
        if (open) {
            // Not laid out yet: onLayout opens it.
            if (height.get() === 0) return
            progress.set(withSpring(1, SPRING_STANDARD))
            return
        }
        progress.set(
            withSpring(0, SPRING_STANDARD, finished => {
                if (finished) scheduleOnRN(setMounted, false)
            }),
        )
    }, [open, mounted, height, progress])

    const reveal = useAnimatedStyle(() => ({
        height: height.get() * progress.get(),
        opacity: progress.get(),
    }))
    if (!mounted) return null

    return (
        <Animated.View style={[styles.reveal, reveal]}>
            {/* Absolute, so it is measured at its own height rather than the room it has been given. */}
            <View
                onLayout={event => {
                    const measured = event.nativeEvent.layout.height
                    if (measured === 0) return
                    if (height.get() !== 0) {
                        height.set(withSpring(measured, SPRING_STANDARD))
                        return
                    }
                    height.set(measured)
                    if (open) progress.set(withSpring(1, SPRING_STANDARD))
                }}
                style={styles.revealContent}
            >
                {open ? children : shown}
            </View>
        </Animated.View>
    )
}

/**
 * The input's room as the text field and a slash command's pills take each other's place (`swapKey` changes): it
 * eases from the one's height to the other's instead of jumping. Otherwise as tall as its content, so the text
 * field's own growth is left to it. The content is not remounted by a swap: the text field stays mounted under the
 * pills, so the keyboard has a field to stay on.
 */
export function InputSwap({
    swapKey,
    children,
}: {
    swapKey: boolean
    children: ReactNode
}) {
    const reducedMotion = useReducedMotion()
    const content = useRef<ComponentRef<typeof View>>(null)
    const [measured, setMeasured] = useState(0)
    const [shownKey, setShownKey] = useState(swapKey)
    // The height eased from while a swap runs, and whether the new content has been measured to ease to.
    const [from, setFrom] = useState<number | null>(null)
    const [easing, setEasing] = useState(false)
    if (shownKey !== swapKey) {
        setShownKey(swapKey)
        setEasing(false)
        setFrom(!reducedMotion && measured > 0 ? measured : null)
    }
    const room = useSharedValue(0)
    const eased = useAnimatedStyle(() => ({ height: room.get() }))
    const end = () => {
        setFrom(null)
        setEasing(false)
    }
    // The new content is measured once laid out: at the same height, no layout event would come.
    // biome-ignore lint/correctness/useExhaustiveDependencies: `end` only resets this state, whichever render made it
    useLayoutEffect(() => {
        if (from === null || easing) return
        content.current?.measure((_x, _y, _width, height) => {
            room.set(from)
            room.set(
                withTiming(height, INPUT_HEIGHT_TIMING, finished => {
                    if (finished) scheduleOnRN(end)
                }),
            )
            setEasing(true)
        })
    }, [from, easing, room])
    const swapping = from !== null
    // During a swap, a spacer of its own holds the room while the content lies over it. Reanimated leaves the last
    // height it set on a view, so a view that keeps living after the swap must never be given one.
    // Never flattened: a style coming or going would move the fields into a new native view, and a moved field
    // loses its focus, which hides the keyboard.
    return (
        <View collapsable={false} style={swapping && styles.reveal}>
            {swapping && (
                <Animated.View style={easing ? eased : { height: from }} />
            )}
            <View
                ref={content}
                collapsable={false}
                style={swapping && styles.swapContent}
                onLayout={event => setMeasured(event.nativeEvent.layout.height)}
            >
                {children}
            </View>
        </View>
    )
}

/**
 * useChatInputFloatingWidth + the FloatingSlot of ChatInputSendButton: a slot that is `width` wide while visible
 * and takes no room at all (the row's gap included) otherwise. Its content is centred over it, so it can finish
 * fading out while the slot is already closing.
 */
export function FloatingSlot({
    visible,
    width,
    height,
    gap,
    children,
}: {
    visible: boolean
    width: number
    height: number
    /** The row's gap, taken back with a negative margin while the slot is closed. */
    gap: number
    children: ReactNode
}) {
    const progress = useSharedValue(visible ? 1 : 0)
    useEffect(() => {
        progress.set(withTiming(visible ? 1 : 0, SLIDE_TIMING))
    }, [visible, progress])
    const style = useAnimatedStyle(() => ({
        width: width * progress.get(),
        marginLeft: -gap * (1 - progress.get()),
    }))
    return (
        <Animated.View style={[styles.slot, { height }, style]}>
            {children}
        </Animated.View>
    )
}

/** Pressable with the PressableOpacity feedback the reference's chat input buttons use. */
export function PressableOpacity({
    style,
    ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
    return (
        <Pressable
            {...props}
            style={({ pressed }) => [style, pressed && styles.pressed]}
        />
    )
}

/**
 * ChatInputScrimGradient: the chat's background colour fading in over `height` and solid below that, behind the
 * input. Positioned half its gradient above the container it is in (the container itself overlaps the chat by the
 * same half), so the messages are covered gradually and fully where the input is.
 */
export function ChatInputScrim({
    height,
    color,
    inline = false,
    style,
}: {
    height: number
    color: string
    /** Animated opacity, for the cross-fade with the typing indicator's scrim. */
    style?: StyleProp<AnimatedStyle<ViewStyle>>
    /** ChatInputScrimGradient `inline`: the whole gradient sits above, as behind the typing indicator. */
    inline?: boolean
}) {
    return (
        <Animated.View
            pointerEvents="none"
            style={[
                styles.scrim,
                { top: inline ? -height : -height / 2 },
                style,
            ]}
        >
            {/* Keyed by colour: react-native-svg keeps a gradient's first stops, so a theme change remounts it. */}
            <Svg key={color} width="100%" height={height}>
                <Defs>
                    <LinearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">
                        <Stop offset="0" stopColor={color} stopOpacity={0} />
                        <Stop offset="1" stopColor={color} stopOpacity={1} />
                    </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#scrim)" />
            </Svg>
            <Animated.View style={{ flex: 1, backgroundColor: color }} />
        </Animated.View>
    )
}

const styles = StyleSheet.create((_theme, runtime) => ({
    slot: { alignItems: 'center', justifyContent: 'center' },
    pressed: { opacity: 0.5 },
    // Solid down to the screen's edge, behind the keyboard area and navigation bar below the input.
    scrim: {
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: -runtime.screen.height,
    },
    // Clips the row to the room it has been given so far.
    reveal: { overflow: 'hidden' },
    // Over InputSwap's spacer, at its own height.
    swapContent: { position: 'absolute', top: 0, left: 0, right: 0 },
    // Pinned to the top of that room, so the row rises with it from behind the card.
    revealContent: { position: 'absolute', top: 0, left: 0, right: 0 },
}))
