import { useNavigation, useRoute } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Permission } from '../../../core/discord/permissions'
import {
    SegmentedControl,
    SegmentedControlPages,
} from '../../../design/components/inputs/SegmentedControl'
import { useSegmentedControlState } from '../../../design/components/inputs/useSegmentedControlState'
import { NavigatorHeader } from '../../../design/components/layout/NavigatorHeader'
import { HeaderSubmit } from '../../../design/components/layout/SettingsScaffold'
import { t } from '../../../i18n'
import { useGuildPermissions } from '../../../stores/permissions'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { RoleDisplay } from './RoleDisplay'
import { RoleMembers } from './RoleMembers'
import { RolePermissions } from './RolePermissions'
import { formOf, useSaveRole } from './useSaveRole'
import type { Guild, Role } from '../../../stores/guilds'
import type { RoleEditParams } from './routes'

/**
 * GuildSettingsRoleEdit: Display, Permissions and Manage Members. Ours: swipeable tabs instead of the reference's
 * sub-screens, and one Save for the Display and Permissions tabs. @everyone has only its permissions.
 */
function RoleForm({ guild, role }: { guild: Guild; role: Role }) {
    const navigation = useNavigation()
    const everyone = role.id === guild.id
    const mine = useGuildPermissions(guild.id)
    const [form, setForm] = useState(() => formOf(role))
    const { save, submitting, nameError, hasChanges } = useSaveRole(
        guild.id,
        role,
        form,
    )
    const permissions = (
        <RolePermissions
            permissions={form.permissions}
            mine={mine}
            onChange={next => setForm({ ...form, permissions: next })}
        />
    )
    const tabs = useSegmentedControlState({
        items: [
            {
                id: 'display',
                label: t('serverSettings.roles.display'),
                page: (
                    <RoleDisplay
                        guildId={guild.id}
                        role={role}
                        form={form}
                        nameError={nameError}
                        onChange={setForm}
                    />
                ),
            },
            {
                id: 'permissions',
                label: t('serverSettings.roles.permissions'),
                page: permissions,
            },
            {
                id: 'members',
                label: t('serverSettings.roles.manageMembers'),
                page: <RoleMembers guildId={guild.id} role={role} />,
            },
        ],
    })
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={role.name ?? ''}
                onBack={() => navigation.goBack()}
                backgroundColor="MOBILE_ACTIONSHEET_BACKGROUND"
                trailing={
                    <HeaderSubmit
                        label={t('settings.save')}
                        enabled={hasChanges}
                        submitting={submitting}
                        onPress={save}
                    />
                }
            />
            {everyone ? (
                permissions
            ) : (
                <>
                    <View style={styles.tabs}>
                        <SegmentedControl state={tabs} />
                    </View>
                    <SegmentedControlPages state={tabs} />
                </>
            )}
        </View>
    )
}

/** GuildSettingsRoleEdit for the route's role. Goes back when the role is deleted. */
export function RoleEditScreen() {
    const navigation = useNavigation()
    const { roleId } = useRoute().params as RoleEditParams
    const guild = useSettingsGuild(Permission.MANAGE_ROLES)
    const role = guild?.roles[roleId]
    useEffect(() => {
        if (guild && !role) navigation.goBack()
    }, [guild, role, navigation])
    return guild && role ? <RoleForm guild={guild} role={role} /> : null
}

const styles = StyleSheet.create(theme => ({
    container: {
        flex: 1,
        // As SettingsScaffold's.
        backgroundColor: theme.background
            ? theme.colors.BACKGROUND_BASE_LOWEST
            : theme.colors.MOBILE_ACTIONSHEET_BACKGROUND,
    },
    tabs: {
        paddingHorizontal: theme.space.PX_16,
        paddingTop: theme.space.PX_8,
    },
}))
