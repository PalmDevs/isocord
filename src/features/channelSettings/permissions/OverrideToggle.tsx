import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { OverrideState } from './overwrites'
import type { IconName } from '../../../design/icons/Icon'
import type { SemanticColor } from '../../../design/tokens'

const OPTIONS: {
    state: OverrideState
    icon: IconName
    color: SemanticColor
    label:
        | 'channelPermissions.deny'
        | 'channelPermissions.passthrough'
        | 'channelPermissions.allow'
}[] = [
    {
        state: OverrideState.DENY,
        icon: 'DenyIcon',
        color: 'ICON_FEEDBACK_CRITICAL',
        label: 'channelPermissions.deny',
    },
    {
        state: OverrideState.PASSTHROUGH,
        icon: 'SlashIcon',
        color: 'INTERACTIVE_TEXT_DEFAULT',
        label: 'channelPermissions.passthrough',
    },
    {
        state: OverrideState.ALLOW,
        icon: 'CheckmarkLargeBoldIcon',
        color: 'ICON_FEEDBACK_POSITIVE',
        label: 'channelPermissions.allow',
    },
]

/**
 * ChannelSettingsPermissionsOverrideCheckbox: Deny, Passthrough and Allow side by side, the picked one filled in
 * its colour. Ours rounds it as the SegmentedControl, where the reference uses its own corners.
 */
export function OverrideToggle({
    title,
    value,
    disabled = false,
    onChange,
}: {
    /** The permission's name, for accessibility. */
    title: string
    value: OverrideState
    disabled?: boolean
    onChange: (value: OverrideState) => void
}) {
    return (
        <View
            accessibilityRole="radiogroup"
            accessibilityLabel={title}
            pointerEvents={disabled ? 'none' : 'auto'}
            style={[styles.container, disabled && styles.disabled]}
        >
            {OPTIONS.map(option => {
                const selected = option.state === value
                return (
                    <RipplePressable
                        key={option.state}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`${title}, ${t(option.label)}`}
                        onPress={() => {
                            if (!selected) onChange(option.state)
                        }}
                        style={[
                            styles.option,
                            selected && styles.selected(option.state),
                        ]}
                    >
                        <Icon
                            name={option.icon}
                            size="sm"
                            color={selected ? 'WHITE' : option.color}
                        />
                    </RipplePressable>
                )
            })}
        </View>
    )
}

const PADDING = 4
/** ChannelSettingsPermissionsOverrideCheckbox's disabled look, shared by the remove buttons. */
export const DISABLED_OPACITY = 0.3

const styles = StyleSheet.create(theme => {
    const radius = theme.modules.mobile.SEGMENTED_CONTROL_BORDER_RADIUS
    return {
        container: {
            flexDirection: 'row',
            gap: PADDING,
            padding: PADDING,
            borderRadius: radius + PADDING,
            backgroundColor: theme.colors.MOBILE_SEGMENTED_CONTROL_BACKGROUND,
        },
        option: {
            paddingHorizontal: theme.space.PX_8,
            paddingVertical: theme.space.PX_4,
            borderRadius: radius,
        },
        selected: (state: OverrideState) => ({
            backgroundColor:
                state === OverrideState.DENY
                    ? theme.colors.ICON_FEEDBACK_CRITICAL
                    : state === OverrideState.ALLOW
                      ? theme.colors.ICON_FEEDBACK_POSITIVE
                      : theme.colors.INTERACTIVE_BACKGROUND_SELECTED,
        }),
        disabled: { opacity: DISABLED_OPACITY },
    }
})
