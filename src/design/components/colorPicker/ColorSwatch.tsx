import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { contrastRatio } from '../../colors'
import { Icon } from '../../icons/Icon'
import { RipplePressable } from '../buttons/RipplePressable'
import type { StyleProp, ViewStyle } from 'react-native'
import type { IconName } from '../../icons/Icon'

/** Returns white or black, whichever reads better over `color` (getHigherContrastColor). */
export function useContrastingIconColor(color: string): 'WHITE' | 'BLACK' {
    const { theme } = useUnistyles()
    const { WHITE, BLACK } = theme.colors
    return contrastRatio(color, WHITE) >= contrastRatio(color, BLACK)
        ? 'WHITE'
        : 'BLACK'
}

/** ColorBlock: a pressable square of a colour, with `icon` drawn on it, such as ColorButton's pencil. */
export function ColorSwatch({
    color,
    icon,
    accessibilityLabel,
    onPress,
    style,
}: {
    color: string
    icon?: IconName
    accessibilityLabel?: string
    onPress: () => void
    style?: StyleProp<ViewStyle>
}) {
    const iconColor = useContrastingIconColor(color)
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            onPress={onPress}
            style={[styles.swatch, { backgroundColor: color }, style]}
        >
            {icon && <Icon name={icon} size="xs" color={iconColor} />}
        </RipplePressable>
    )
}

const styles = StyleSheet.create(theme => ({
    swatch: {
        minWidth: theme.space.PX_32,
        height: theme.space.PX_32,
        borderRadius: theme.radii.xs,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
}))
