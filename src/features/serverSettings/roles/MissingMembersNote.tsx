import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { logger } from '../../../core/log'
import { Text } from '../../../design/components/Text'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { useRoleMemberCounts } from '../../../stores/roleActions'

const log = logger('ServerSettings')

/**
 * GuildSettingsRoleMembers' missingMembers note: shown when the role has more members than the list holds, which
 * is capped by the member ids the API returns.
 */
export function MissingMembersNote({
    guildId,
    roleId,
    shown,
}: {
    guildId: string
    roleId: string
    shown: number
}) {
    const count = useRoleMemberCounts(guildId, error =>
        log.warn('Could not count the role members', error),
    )?.[roleId]
    if (count === undefined || count <= shown) return null
    return (
        <View style={styles.note}>
            <Icon name="CircleInformationIcon" size="md" color="TEXT_LINK" />
            <Text
                variant="body-sm/medium"
                color="TEXT_DEFAULT"
                style={styles.text}
            >
                {t('serverSettings.roles.missingMembers')}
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
        borderColor: theme.colors.ICON_FEEDBACK_INFO,
        backgroundColor: theme.colors.BACKGROUND_FEEDBACK_MOD_INFO,
        padding: theme.space.PX_8,
    },
    text: { marginLeft: theme.space.PX_8, flex: 1 },
}))
