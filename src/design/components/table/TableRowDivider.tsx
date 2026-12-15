import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'

/** TableRowDivider: a hairline between two rows, inset to line up with the label (past the icon when the rows have one). */
export function TableRowDivider({
    adjustSpacingForIcon = false,
}: {
    adjustSpacingForIcon?: boolean
}) {
    return (
        <View style={styles.divider(adjustSpacingForIcon)}>
            <View style={styles.line} />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    divider: (adjustSpacingForIcon: boolean) => ({
        height: 1,
        marginTop: -1,
        paddingStart: adjustSpacingForIcon
            ? theme.modules.mobile.TABLE_ROW_DIVIDER_PADDING
            : theme.space.PX_12,
    }),
    line: { height: 1, backgroundColor: theme.colors.BORDER_SUBTLE },
}))
