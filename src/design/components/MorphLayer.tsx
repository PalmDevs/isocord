import Animated, {
    interpolate,
    useAnimatedStyle,
} from 'react-native-reanimated'
import { MODAL_HIDDEN } from '../tokens/motion'
import type { StyleProp, ViewStyle } from 'react-native'
import type { DerivedValue } from 'react-native-reanimated'

/**
 * One state's contents in a frame that morphs between states, such as the voice dock's pre-join, dock and PIP. They
 * fade and shrink away like an alert as `hidden` goes to 1, while the next state's enter the same way. Their
 * children keep fixed sizes, so the frame never relayouts them.
 */
export function MorphLayer({
    hidden,
    shown,
    pointerEvents = 'auto',
    style,
    children,
}: {
    hidden: DerivedValue<number>
    /** Whether this state is the card's own: only then it takes touches and is read out. */
    shown: boolean
    pointerEvents?: 'auto' | 'box-none'
    style: StyleProp<ViewStyle>
    children: React.ReactNode
}) {
    const fade = useAnimatedStyle(() => {
        const progress = hidden.get()
        return {
            opacity: interpolate(progress, [0, 1], [1, MODAL_HIDDEN.opacity]),
            transform: [
                {
                    scale: interpolate(
                        progress,
                        [0, 1],
                        [1, MODAL_HIDDEN.scale],
                    ),
                },
            ],
        }
    })
    return (
        <Animated.View
            pointerEvents={shown ? pointerEvents : 'none'}
            importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}
            style={[style, fade]}
        >
            {children}
        </Animated.View>
    )
}
