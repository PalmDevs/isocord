import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'

/** ForumPostNewTag: the pill on a post that is new since the user last viewed the forum. */
export function ForumNewTag() {
    return (
        <View style={styles.tag}>
            <Text
                variant="body-xs/semibold"
                color="BADGE_PRIMARY_TEXT"
                style={styles.text}
            >
                {t('forum.new')}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // void/NewTag.
    tag: {
        paddingVertical: 1,
        paddingHorizontal: theme.space.PX_4,
        borderRadius: theme.radii.round,
        backgroundColor: theme.colors.BADGE_PRIMARY_BACKGROUND,
    },
    text: { textTransform: 'uppercase' },
}))
