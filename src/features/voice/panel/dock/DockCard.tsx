import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { cardFrame } from './dockFrame'
import { presenceStyle } from './useCardPresence'
import type { CardPresence } from './useCardPresence'
import type { DockMotion } from './useDockMotion'

/**
 * The card: its frame is the dock's motion, blended into the pre-join's and the PIP's. It enters and leaves like an
 * alert, and follows a finger pulling the pre-join down.
 */
export function DockCard({
    motion,
    presence,
    hidden,
    children,
}: {
    motion: DockMotion
    presence: CardPresence
    hidden: boolean
    children: React.ReactNode
}) {
    const { theme } = useUnistyles()
    const radius = theme.radii.lg
    const cardStyle = useAnimatedStyle(() => {
        const frame = cardFrame(motion, radius)
        const alert = presenceStyle(presence)
        return {
            width: frame.width,
            height: frame.height,
            borderTopLeftRadius: frame.topRadius,
            borderTopRightRadius: frame.topRadius,
            borderBottomLeftRadius: frame.bottomRadius,
            borderBottomRightRadius: frame.bottomRadius,
            opacity: alert.opacity,
            transform: [
                { translateX: frame.x },
                { translateY: frame.y + presence.drag.get() },
                { scale: alert.scale },
                { translateY: alert.translateY },
            ],
        }
    })
    return (
        <Animated.View
            pointerEvents={hidden ? 'none' : 'box-none'}
            importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
            style={[styles.card, cardStyle]}
        >
            {children}
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => ({
    // Absolute children without insets are centred by these, so they follow the card's frame.
    card: {
        position: 'absolute',
        left: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: theme.colors.MOBILE_VOICE_PANEL_BACKGROUND,
    },
}))
