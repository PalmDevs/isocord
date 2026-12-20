import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Text } from '../../../design/components/Text'
import { Icon } from '../../../design/icons/Icon'

/** HelpMessage with HelpMessageTypes.WARNING: an icon and a line of warning text in a tinted box. */
export function WarningNote({ text }: { text: string }) {
    return (
        <View style={styles.note}>
            <Icon name="WarningIcon" size="md" color="ICON_FEEDBACK_WARNING" />
            <Text
                variant="body-sm/medium"
                color="TEXT_DEFAULT"
                style={styles.text}
            >
                {text}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    note: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: theme.radii.md,
        borderWidth: 1,
        borderColor: theme.colors.BORDER_FEEDBACK_WARNING,
        backgroundColor: theme.colors.BACKGROUND_FEEDBACK_MOD_WARNING,
        padding: theme.space.PX_8,
    },
    text: { marginLeft: theme.space.PX_8, flex: 1 },
}))
