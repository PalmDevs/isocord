import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { showColorPicker } from '../../design/components/colorPicker/ColorPickerSheet'
import { ColorSwatch } from '../../design/components/colorPicker/ColorSwatch'
import { Text } from '../../design/components/Text'
import { TableSwitchRow } from '../../design/components/table/TableControlRows'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { rawColors } from '../../design/tokens/generated/rawColors'
import { t } from '../../i18n'
import { hexColor, hexToRgb } from '../chat/color'

/** UserProfileThemePicker: both colours start here when the profile has no theme. */
const DEFAULT_COLOR = hexToRgb(rawColors.PRIMARY_530)

/**
 * UserProfileThemePicker: the primary and accent colours, each opening the colour picker. Isocord's own switch turns
 * the theme off, and on again with the colours it had, else the picker's defaults.
 */
export function ThemeColorsField({
    colors,
    onChange,
}: {
    /** The profile's own theme, undefined when it has none. */
    colors: [number, number] | undefined
    onChange: (colors: [number, number] | null) => void
}) {
    const [last, setLast] = useState<[number, number]>(
        colors ?? [DEFAULT_COLOR, DEFAULT_COLOR],
    )
    if (colors && (colors[0] !== last[0] || colors[1] !== last[1]))
        setLast(colors)
    const [primary, accent] = last
    return (
        <View style={styles.field}>
            <TableRowGroup>
                <TableSwitchRow
                    label={t('profileEditor.profileTheme')}
                    value={colors !== undefined}
                    onValueChange={on => onChange(on ? last : null)}
                />
            </TableRowGroup>
            {colors && (
                <View style={styles.colors}>
                    <ColorButton
                        color={primary}
                        label={t('profileEditor.primary')}
                        onSelect={color => onChange([color, accent])}
                    />
                    <ColorButton
                        color={accent}
                        label={t('profileEditor.accent')}
                        onSelect={color => onChange([primary, color])}
                    />
                </View>
            )}
        </View>
    )
}

/** ColorButton: a swatch with a pencil, and its label under it. */
function ColorButton({
    color,
    label,
    onSelect,
}: {
    color: number
    label: string
    onSelect: (color: number) => void
}) {
    const hex = hexColor(color)
    return (
        <View style={styles.button}>
            <ColorSwatch
                color={hex}
                icon="PencilIcon"
                accessibilityLabel={label}
                style={styles.swatch}
                onPress={() =>
                    showColorPicker({
                        color: hex,
                        onSelect: next => onSelect(hexToRgb(next)),
                    })
                }
            />
            <Text variant="text-xs/medium" color="TEXT_MUTED">
                {label}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    field: { gap: theme.space.PX_16 },
    colors: { flexDirection: 'row', gap: theme.space.PX_16 },
    // The two colours share the row evenly.
    button: { flex: 1, alignItems: 'center', gap: theme.space.PX_4 },
    swatch: {
        alignSelf: 'stretch',
        height: theme.space.PX_48,
        alignItems: 'flex-end',
        justifyContent: 'flex-start',
        padding: theme.space.PX_4,
    },
}))
