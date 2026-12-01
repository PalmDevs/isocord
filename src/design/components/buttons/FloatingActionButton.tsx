import Animated from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../../icons/Icon'
import { useAboveOverlaysStyle } from '../layout/OverlaySpacer'
import { VARIANTS } from './buttonVariants'
import { FAB_SIZE } from './fabSize'
import { RipplePressable } from './RipplePressable'
import type { IconName } from '../../icons/Icon'

/** FloatingActionButton: a primary action over the page's bottom right corner, above the docked overlays. */
export function FloatingActionButton({
    icon,
    accessibilityLabel,
    onPress,
}: {
    icon: IconName
    accessibilityLabel: string
    onPress: () => void
}) {
    const aboveOverlays = useAboveOverlaysStyle()
    return (
        <Animated.View style={[styles.position, aboveOverlays]}>
            <RipplePressable
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                onPress={onPress}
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
