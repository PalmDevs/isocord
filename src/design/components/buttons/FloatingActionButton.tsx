import Animated from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../../icons/Icon'
import { useAboveOverlaysStyle } from '../layout/OverlaySpacer'
import { VARIANTS } from './buttonVariants'
import { FAB_SIZE } from './fabSize'
import { RipplePressable } from './RipplePressable'
import type { StyleProp, ViewStyle } from 'react-native'
import type { IconName } from '../../icons/Icon'

/** Button's dimming while it cannot be pressed. */
const DISABLED_OPACITY = 0.5

/** FloatingActionButton: a primary action over the page's bottom right corner, above the docked overlays. */
export function FloatingActionButton({
    icon,
    accessibilityLabel,
    onPress,
    disabled = false,
    onPressDisabled,
    style,
}: {
    icon: IconName
    accessibilityLabel: string
    onPress: () => void
    /** Dimmed, as Button's disabled state, and pressable only with `onPressDisabled`. */
    disabled?: boolean
    /** Says why it is disabled, such as in a toast. */
    onPressDisabled?: () => void
    /** Moves it, such as above a bottom inset. */
    style?: StyleProp<ViewStyle>
}) {
    const aboveOverlays = useAboveOverlaysStyle()
    return (
        <Animated.View
            style={[
                styles.position,
                style,
                disabled && styles.disabled,
                aboveOverlays,
            ]}
        >
            <RipplePressable
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                accessibilityState={{ disabled }}
                disabled={disabled && !onPressDisabled}
                onPress={disabled ? onPressDisabled : onPress}
                style={styles.button}
            >
                <Icon name={icon} color={VARIANTS.primary.text} />
            </RipplePressable>
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => ({
    position: {
        position: 'absolute',
        right: theme.space.PX_16,
        bottom: theme.space.PX_16,
        borderRadius: theme.radii.lg,
        boxShadow: theme.shadows.SHADOW_HIGH,
    },
    disabled: { opacity: DISABLED_OPACITY },
    button: {
        width: FAB_SIZE,
        height: FAB_SIZE,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderRadius: theme.radii.lg,
        backgroundColor: theme.colors[VARIANTS.primary.background],
    },
}))
