import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { Text } from '../../design/components/Text'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import { ProfileHeaderFrame } from './GuildProfileHeader'
import { ProfileGradient } from './GuildProfileView'

/**
 * GuildProfileLoadingError and RestrictedGuildProfileView: a profile that failed to load, with a tap to try again, or
 * one the server keeps private.
 */
export function GuildProfileUnavailable({
    restricted,
    onRetry,
}: {
    restricted: boolean
    onRetry: () => void
}) {
    return (
        <View>
            <ProfileGradient />
            <ProfileHeaderFrame
                icon={
                    restricted ? (
                        <Text
                            variant="heading-xl/semibold"
                            color="TEXT_DEFAULT"
                        >
                            ?
                        </Text>
                    ) : (
                        <Icon
                            name="WarningIcon"
                            size="lg"
                            color="TEXT_FEEDBACK_WARNING"
                        />
                    )
                }
            />
            <View style={styles.body}>
                <Text
                    variant="heading-lg/semibold"
                    color="MOBILE_TEXT_HEADING_PRIMARY"
                >
                    {t(
                        restricted
                            ? 'guildProfile.privateServer'
                            : 'guildProfile.unknownServer',
                    )}
                </Text>
                {restricted ? (
                    <Text variant="text-md/medium" color="TEXT_SUBTLE">
                        {t('guildProfile.privateDescription')}
                    </Text>
                ) : (
                    <RipplePressable
                        accessibilityRole="button"
                        accessibilityLabel={t('guildProfile.retry')}
                        onPress={onRetry}
                        style={styles.error}
                    >
                        <Icon
                            name="WarningIcon"
                            size="sm"
                            color="TEXT_FEEDBACK_WARNING"
                        />
                        <Text
                            variant="text-sm/normal"
                            color="TEXT_FEEDBACK_WARNING"
                        >
                            {t('guildProfile.loadFailed')}
                        </Text>
                    </RipplePressable>
                )}
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    body: {
        marginTop: theme.space.PX_12,
        paddingHorizontal: theme.space.PX_16,
        gap: theme.space.PX_16,
    },
    error: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
}))
