import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Permission } from '../../../core/discord/permissions'
import { MAX_ROLE_NAME_LENGTH } from '../../../core/discord/roles'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { SearchField } from '../../../design/components/inputs/SearchField'
import { NavigatorHeader } from '../../../design/components/layout/NavigatorHeader'
import { HeaderSubmit } from '../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../design/components/Text'
import { TableRowGroupTitle } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { createRole, useRoleMemberCounts } from '../../../stores/roleActions'
import { showToast } from '../../toasts'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { RoleRow } from './RoleRow'
import { RolesList } from './RolesList'
import { highestPosition, movableRange } from './rolesOrder'
import { ROLE_ROUTES } from './routes'
import { useMoveRoles } from './useMoveRoles'
import type { ReactNode } from 'react'
import type { Guild } from '../../../stores/guilds'
import type { RoleEditParams } from './routes'

const log = logger('ServerSettings')

/** GuildSettingsRoles: the search, @everyone and the server's roles, and a button that creates a role. */
export function RolesScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const guild = useSettingsGuild(Permission.MANAGE_ROLES)
    const [creating, setCreating] = useState(false)
    const [query, setQuery] = useState('')
    const guildId = guild?.id
    const { roles, onDrop } = useMoveRoles(guild)
    const counts = useRoleMemberCounts(guildId, error =>
        log.warn('Could not load the role counts', error),
    )

    const open = (roleId: string) => {
        if (!guildId) return
        const params: RoleEditParams = { guildId, roleId }
        navigation.navigate(ROLE_ROUTES.edit, params)
    }
    const create = async () => {
        if (!guildId) return
        setCreating(true)
        try {
            const role = await createRole(
                session,
                guildId,
                t('serverSettings.roles.newRole').slice(
                    0,
                    MAX_ROLE_NAME_LENGTH,
                ),
            )
            open(role.id)
        } catch (error) {
            log.warn('Could not create the role', error)
            showToast({
                key: 'server-settings-roles-error',
                variant: 'critical',
                content: t('serverSettings.roles.createError'),
            })
        } finally {
            setCreating(false)
        }
    }

    const needle = query.trim().toLowerCase()
    const shown = needle
        ? roles.filter(role => role.name?.toLowerCase().includes(needle))
        : roles
    const highest = guild ? highestPosition(guild, session.userId) : 0
    // GuildSettingsRoles: no reordering while searching.
    const range = needle ? null : movableRange(roles, highest)
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('serverSettings.roles.title')}
                onBack={() => navigation.goBack()}
                backgroundColor="MOBILE_ACTIONSHEET_BACKGROUND"
                trailing={
                    <HeaderSubmit
                        label={t('serverSettings.roles.create')}
                        enabled
                        submitting={creating}
                        onPress={create}
                    />
                }
            />
            <View style={styles.search}>
                <SearchField
                    placeholder={t('serverSettings.roles.search')}
                    value={query}
                    onChangeText={setQuery}
                />
            </View>
            {guild && (
                <RolesList
                    roles={shown}
                    range={range}
                    highest={highest}
                    counts={counts}
                    header={
                        <RolesHeader
                            guild={guild}
                            count={roles.length}
                            onOpen={open}
                        />
                    }
                    onOpen={open}
                    onDrop={onDrop}
                />
            )}
        </View>
    )
}

/** GuildSettingsRoles' header under the pinned search: what roles are for, @everyone, then the roles' title. */
function RolesHeader({
    guild,
    count,
    onOpen,
}: {
    guild: Guild
    count: number
    onOpen: (roleId: string) => void
}): ReactNode {
    const everyone = guild.roles[guild.id]
    return (
        <View style={styles.header}>
            <View style={styles.padded}>
                <Text variant="text-sm/medium" color="TEXT_MUTED">
                    {t('serverSettings.roles.description')}
                </Text>
            </View>
            {everyone && (
                <RoleRow
                    role={everyone}
                    everyone
                    movable={false}
                    onPress={() => onOpen(everyone.id)}
                />
            )}
            <View style={styles.padded}>
                <TableRowGroupTitle
                    title={t('serverSettings.roles.count', {
                        numRoles: count,
                    })}
                />
                <Text variant="text-sm/medium" color="TEXT_MUTED">
                    {t('serverSettings.roles.intro')}
                </Text>
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        flex: 1,
        // As SettingsScaffold's, whose body scrolls and so cannot hold the list.
        backgroundColor: theme.background
            ? theme.colors.BACKGROUND_BASE_LOWEST
            : theme.colors.MOBILE_ACTIONSHEET_BACKGROUND,
    },
    // Pinned over the list, which scrolls under it.
    search: {
        paddingHorizontal: theme.space.PX_16,
        paddingTop: theme.space.PX_16,
        paddingBottom: theme.space.PX_8,
    },
    header: { gap: theme.space.PX_16, paddingBottom: theme.space.PX_8 },
    padded: { paddingHorizontal: theme.space.PX_16, gap: theme.space.PX_8 },
}))
