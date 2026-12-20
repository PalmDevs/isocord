import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../icons/Icon'
import { Text } from './Text'

/**
 * Mana's InlineNotice of the info type: an icon and a message in a tinted, bordered box. The reference's
 * BACKGROUND_FEEDBACK_MOD_INFO is not generated yet: BACKGROUND_FEEDBACK_MOD_INFO stands in.
 */
export function InlineNotice({ message }: { message: string }) {
    return (
        <View style={styles.container}>
            <Icon
                name="CircleInformationIcon"
                size="sm"
                color="ICON_FEEDBACK_INFO"
                style={styles.icon}
            />
            <Text
                variant="body-sm/normal"
                color="TEXT_DEFAULT"
                style={styles.text}
            >
                {message}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: theme.space.PX_8,
        padding: theme.space.PX_12,
        borderRadius: theme.radii.sm,
        borderWidth: 1,
        backgroundColor: theme.colors.BACKGROUND_FEEDBACK_MOD_INFO,
        borderColor: theme.colors.INLINENOTICE_BORDER_INFO,
    },
    // iconContainer: as tall as a line of body-sm.
    icon: { marginVertical: 1 },
    text: { flex: 1 },
}))
