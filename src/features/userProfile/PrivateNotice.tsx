import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'

/** UserProfilePrivateInfoBanner: why a private profile shows little, in a card like RemediatedNotice's. */
export function PrivateNotice({ username }: { username: string }) {
    return (
        <View style={styles.card}>
            <Text variant="text-sm/normal" color="TEXT_DEFAULT">
                {t('userProfile.private', { username })}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    card: {
        padding: theme.space.PX_12,
        borderRadius: theme.radii.lg,
        borderWidth: 1,
        borderColor: theme.colors.BORDER_MUTED,
    },
}))
