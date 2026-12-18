import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { showColorPicker } from '../../design/components/colorPicker/ColorPickerSheet'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { hexColor, hexToRgb } from '../chat/color'
import { isRequired } from './fields'
import type { ApiComponent } from '../chat/messageComponents/apiComponent'

const SWATCH_SIZE = 24
/** Where the sheet starts while no colour is picked. */
const NO_COLOR = 0

/**
 * Color Picker (newer than the reference, from Discord's developer docs): Role Color's row in a role's settings,
 * named by its colour. Clear selection when not required, as a radio group has.
 */
export function ModalColorPicker({
    component,
    color,
    onChange,
}: {
    component: ApiComponent
    color: number | null
    onChange: (color: number | null) => void
}) {
    return (
        <View style={styles.group}>
            <TableRowGroup>
                <TableRow
                    label={
                        color === null
                            ? t('colorPicker.title')
                            : hexColor(color).toUpperCase()
                    }
                    trailing={
                        color === null ? undefined : (
                            <View style={styles.swatch(hexColor(color))} />
                        )
                    }
                    arrow
                    onPress={() =>
                        showColorPicker({
                            color: hexColor(color ?? NO_COLOR),
                            onSelect: picked => onChange(hexToRgb(picked)),
                        })
                    }
                />
            </TableRowGroup>
            {!isRequired(component) && color !== null && (
                <TableRow
                    icon={<TableRowIcon name="XSmallIcon" />}
                    label={t('modal.clearSelection')}
                    start
                    end
                    onPress={() => onChange(null)}
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    group: { gap: theme.space.PX_8 },
    swatch: (color: string) => ({
        width: SWATCH_SIZE,
        height: SWATCH_SIZE,
        borderRadius: theme.radii.round,
        backgroundColor: color,
    }),
}))
