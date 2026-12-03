import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../../icons/Icon'
import { Text } from '../Text'
import { RipplePressable } from './RipplePressable'
import type { IconName } from '../../icons/Icon'

/**
 * A pill that opens a picker or toggles a choice, as the message search's filter chips: secondary, and primary while
 * `selected`. The weight stays.
 */
export function Chip({
    label,
    selected = false,
    icon,
    trailingIcon,
    onPress,
}: {
    label: string
    selected?: boolean
    /** Drawn before the label, e.g. what the filter is about. */
    icon?: IconName
    trailingIcon?: IconName
    onPress: () => void
}) {
    const color = selected
        ? 'CONTROL_PRIMARY_TEXT_DEFAULT'
        : 'CONTROL_SECONDARY_TEXT_DEFAULT'
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={label}
            onPress={onPress}
            style={[styles.chip, selected && styles.selected]}
        >
            {icon && <Icon name={icon} size="xs" color={color} />}
            <Text variant="text-sm/medium" color={color} lineClamp={1}>
                {label}
            </Text>
            {trailingIcon && (
                <Icon name={trailingIcon} size="xs" color={color} />
            )}
        </RipplePressable>
    )
}

const styles = StyleSheet.create(theme => ({
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
        height: theme.space.PX_32,
        paddingHorizontal: theme.space.PX_12,
        overflow: 'hidden',
        borderWidth: 1,
        borderRadius: theme.radii.round,
        borderColor: theme.colors.CONTROL_SECONDARY_BORDER_DEFAULT,
        backgroundColor: theme.colors.CONTROL_SECONDARY_BACKGROUND_DEFAULT,
    },
    selected: {
        borderColor: theme.colors.CONTROL_PRIMARY_BORDER_DEFAULT,
        backgroundColor: theme.colors.CONTROL_PRIMARY_BACKGROUND_DEFAULT,
    },
}))
