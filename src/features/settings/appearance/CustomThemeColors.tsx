import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { hslColor } from '../../../design/colors'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { showColorPicker } from '../../../design/components/colorPicker/ColorPickerSheet'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'

/** Our own limits: the reference has no builder on mobile. */
// shortcut: five colours is plenty for a gradient and keeps the list short.
const MIN_COLORS = 1
const MAX_COLORS = 5
const NEW_COLOR_HUE = 220
const NEW_COLOR_SATURATION = 1
const NEW_COLOR_LIGHTNESS = 0.5
const SWATCH_SIZE = 24

/**
 * The gradient's colours, one row each with its swatch and hex value, then Add color.
 * A row opens the colour picker. Isocord's own, the mobile client has no builder.
 */
export function CustomThemeColors({
    colors,
    onChange,
}: {
    colors: string[]
    onChange: (colors: string[]) => void
}) {
    return (
        <TableRowGroup title={t('settings.theme.custom.colors')} hasIcons>
            {colors.map((color, index) => (
                <TableRow
                    // biome-ignore lint/suspicious/noArrayIndexKey: stops have no id
                    key={index}
                    label={color}
                    icon={<View style={styles.swatch(color)} />}
                    trailing={
                        colors.length > MIN_COLORS ? (
                            <IconButton
                                icon="TrashIcon"
                                variant="destructive"
                                size="sm"
                                accessibilityLabel={t(
                                    'settings.theme.custom.removeColor',
                                )}
                                onPress={() =>
                                    onChange(
                                        colors.filter((_, i) => i !== index),
                                    )
                                }
                            />
                        ) : undefined
                    }
                    onPress={() =>
                        showColorPicker({
                            color,
                            onSelect: next =>
                                onChange(
                                    colors.map((existing, i) =>
                                        i === index ? next : existing,
                                    ),
                                ),
                        })
                    }
                />
            ))}
            <TableRow
                label={t('settings.theme.custom.addColor')}
                icon={<TableRowIcon name="CirclePlusIcon" />}
                disabled={colors.length >= MAX_COLORS}
                onPress={() =>
                    onChange([
                        ...colors,
                        hslColor(
                            NEW_COLOR_HUE,
                            NEW_COLOR_SATURATION,
                            NEW_COLOR_LIGHTNESS,
                        ),
                    ])
                }
            />
        </TableRowGroup>
    )
}

const styles = StyleSheet.create(theme => ({
    swatch: (color: string) => ({
        width: SWATCH_SIZE,
        height: SWATCH_SIZE,
        borderRadius: theme.radii.round,
        backgroundColor: color,
    }),
}))
