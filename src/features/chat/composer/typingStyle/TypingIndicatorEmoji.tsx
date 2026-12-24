import { useEffect, useState } from 'react'
import Animated, {
    cancelAnimation,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withRepeat,
    withSequence,
    withTiming,
} from 'react-native-reanimated'
import { TypingIndicatorAnimation } from '../../../../core/discord/typingIndicatorStyle'
import { useSessionStore } from '../../../../core/react'
import { Emoji } from '../../../../design/components/Emoji'
import {
    TYPING_EMOJI_RING,
    TYPING_EMOJI_STEP_MS,
} from '../../../../design/tokens/motion'
import { settingsStore } from '../../../../stores/settings/settingsStore'
import type { TypingIndicatorEmoji as Data } from '../../../../core/discord/typingIndicatorStyle'

/** The emoji shown when one fails to load. */
const FALLBACK_EMOJI = '\u{1F615}'
const PULSE_SCALE = 1.16
/** The wave's rise and the ring's radius, as fractions of the emoji size. */
const WAVE_RISE = 0.12
const RING_RADIUS = 0.0625
const FULL_TURN = 2 * Math.PI

/**
 * CustomTypingIndicatorAnimatedEmoji: one emoji of a typing indicator style, moving in its turn.
 * Each emoji starts a step after the one before, then waits for the others, so they move one after another.
 * Still with reduced motion. Animated custom emojis also need the user's `animate_emoji` (useCanPlayAnimatedEmoji).
 */
export function TypingIndicatorEmoji({
    emoji,
    index,
    count,
    animation,
    size,
}: {
    emoji: Data
    index: number
    count: number
    animation: number
    size: number
}) {
    const reducedMotion = useReducedMotion()
    const animateEmoji = useSessionStore(
        settingsStore,
        state => state.textAndImages.animateEmoji ?? true,
    )
    const key = emoji.id ?? emoji.name
    const [failed, setFailed] = useState<string | null>(null)
    const scale = useSharedValue(1)
    const angle = useSharedValue(0)
    const translateY = useSharedValue(0)

    useEffect(() => {
        scale.set(1)
        angle.set(0)
        translateY.set(0)
        if (reducedMotion) return
        const delay = index * TYPING_EMOJI_STEP_MS
        const step = { duration: TYPING_EMOJI_STEP_MS }
        const rest = { duration: TYPING_EMOJI_STEP_MS * (count - 1) }
        if (animation === TypingIndicatorAnimation.PULSE)
            scale.set(
                withDelay(
                    delay,
                    withRepeat(
                        withSequence(
                            withTiming(PULSE_SCALE, step),
                            withTiming(1, step),
                            withTiming(1, rest),
                        ),
                        -1,
                    ),
                ),
            )
        else if (animation === TypingIndicatorAnimation.RING)
            angle.set(
                withDelay(
                    delay,
                    withRepeat(withTiming(FULL_TURN, TYPING_EMOJI_RING), -1),
                ),
            )
        else if (animation === TypingIndicatorAnimation.WAVE)
            translateY.set(
                withDelay(
                    delay,
                    withRepeat(
                        withSequence(
                            withTiming(-WAVE_RISE * size, step),
                            withTiming(0, step),
                            withTiming(0, rest),
                        ),
                        -1,
                    ),
                ),
            )
        return () => {
            cancelAnimation(scale)
            cancelAnimation(angle)
            cancelAnimation(translateY)
        }
    }, [animation, index, count, size, reducedMotion, scale, angle, translateY])

    const radius = RING_RADIUS * size
    const moving = useAnimatedStyle(() => {
        const current = angle.get()
        return {
            transform: [
                { scale: scale.get() },
                { translateX: -radius * Math.sin(current) },
                {
                    translateY:
                        translateY.get() + radius * (Math.cos(current) - 1),
                },
            ],
        }
    })

    return (
        <Animated.View style={moving}>
            <Emoji
                emoji={
                    failed === key
                        ? FALLBACK_EMOJI
                        : {
                              id: emoji.id,
                              name: emoji.name,
                              animated:
                                  emoji.animated &&
                                  animateEmoji &&
                                  !reducedMotion,
                          }
                }
                size={size}
                onError={() => setFailed(key)}
            />
        </Animated.View>
    )
}
