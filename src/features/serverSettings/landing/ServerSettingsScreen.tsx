import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { GuildIcon } from '../../../design/components/avatars/GuildIcon'
import { SettingsScaffold } from '../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { useGuildPermissions } from '../../../stores/permissions'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import {
    AppsSection,
    CommunitySection,
    ExpressionSection,
    ManageSection,
    ModerationSection,
    PeopleSection,
    ServerSection,
} from './LandingSections'
import type { Guild } from '../../../stores/guilds'

/** The icon size of the landing header (GuildSettingsModalLanding's icon, `size: 64`). */
const ICON_SIZE = 64

/**
 * GuildSettingsModalLanding: the server's icon and name over its sections of settings. Laid out as the
 * current desktop client groups them, not as the reference's mobile landing.
 */
export function ServerSettingsScreen() {
    const guild = useSettingsGuild()
    return (
        <SettingsScaffold title={t('serverSettings.title')}>
            {guild && <Landing guild={guild} />}
        </SettingsScaffold>
    )
}

function Landing({ guild }: { guild: Guild }) {
    const permissions = useGuildPermissions(guild.id)
    const has = (permission: bigint) => (permissions & permission) !== 0n
    return (
        <>
            <View style={styles.header}>
                <GuildIcon guild={guild} size={ICON_SIZE} />
                <Text
                    variant="heading-lg/semibold"
                    color="TEXT_STRONG"
                    accessibilityRole="header"
                    style={styles.name}
                >
                    {guild.name}
                </Text>
            </View>
            <ServerSection guild={guild} has={has} />
            <ExpressionSection guild={guild} has={has} />
            <PeopleSection guild={guild} has={has} />
            <AppsSection guild={guild} has={has} />
            <ModerationSection guild={guild} has={has} />
            <CommunitySection guild={guild} has={has} />
            <ManageSection guild={guild} has={has} />
        </>
    )
}

const styles = StyleSheet.create(theme => ({
    header: { alignItems: 'center', gap: theme.space.PX_12 },
    name: { textAlign: 'center' },
}))
