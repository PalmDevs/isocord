import { useEffect } from 'react'
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Icon } from '../../../design/icons/Icon'
import {
    BURST_TOGGLE_SPRING,
    BURST_TOGGLE_TIMING,
} from '../../../design/tokens/motion'
import { t } from '../../../i18n'

const SIZE = 40
const FULL_TURN = 360

/** BurstReactionToggle: turns the picker's picks into super reactions. It spins round as it switches. */
export function SuperReactionToggle({
    active,
    onPress,
}: {
    active: boolean
    onPress: () => void
}) {
    const { theme } = useUnistyles()
    const color = active
        ? theme.colors.BACKGROUND_BRAND
        : theme.colors.INPUT_BACKGROUND_DEFAULT
    const background = useSharedValue<string>(color)
    const rotation = useSharedValue(active ? FULL_TURN : 0)
    useEffect(() => {
        background.set(withTiming(color, BURST_TOGGLE_TIMING))
        rotation.set(withSpring(active ? FULL_TURN : 0, BURST_TOGGLE_SPRING))
    }, [active, color, background, rotation])
    const animatedStyle = useAnimatedStyle(() => ({
        backgroundColor: background.get(),
        transform: [{ rotate: `${rotation.get()}deg` }],
    }))

    return (
        <Animated.View style={[styles.container, animatedStyle]}>
            <RipplePressable
                accessibilityRole="switch"
                accessibilityState={{ checked: active }}
                accessibilityLabel={t(
                    active
                        ? 'chat.reactions.superEnabled'
                        : 'chat.reactions.superEnable',
                )}
                onPress={onPress}
                style={styles.button}
            >
                <Icon
                    name="SuperReactionIcon"
                    color={active ? 'WHITE' : 'INTERACTIVE_TEXT_DEFAULT'}
                />
            </RipplePressable>
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        width: SIZE,
        height: SIZE,
        borderRadius: theme.modules.button.BORDER_RADIUS,
        overflow: 'hidden',
    },
    button: { flex: 1, alignItems: 'center', justifyContent: 'center' },
}))
