import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MAX_ROLE_NAME_LENGTH } from '../../../core/discord/roles'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { showColorPicker } from '../../../design/components/colorPicker/ColorPickerSheet'
import { TextInput } from '../../../design/components/inputs/TextInput'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { deleteRole } from '../../../stores/roleActions'
import { hexColor, hexToRgb } from '../../chat/color'
import { showToast } from '../../toasts'
import { showUnavailable } from '../unavailable'
import { RolePage } from './RolePage'
import type { Role } from '../../../stores/guilds'
import type { RoleForm } from './useSaveRole'

const log = logger('ServerSettings')
const SWATCH_SIZE = 24

/**
 * GuildSettingsRoleEditDisplay: the name, Role Style and colour, the icon, and the two switches. Then the
 * reference's Delete Role row. Role Style and the icon aren't built.
 */
export function RoleDisplay({
    guildId,
    role,
    form,
    nameError,
    onChange,
}: {
    guildId: string
    role: Role
    form: RoleForm
    nameError?: string
    onChange: (form: RoleForm) => void
}) {
    return (
        <RolePage>
            <TextInput
                label={t('serverSettings.roles.name')}
                value={form.name}
                maxLength={MAX_ROLE_NAME_LENGTH}
                errorMessage={nameError}
                onChangeText={name => onChange({ ...form, name })}
            />
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.roles.style')}
                    arrow
                    onPress={showUnavailable}
                />
                <TableRow
                    label={t('serverSettings.roles.color')}
                    trailing={
                        <View style={styles.swatch(hexColor(form.color))} />
                    }
                    arrow
                    onPress={() =>
                        showColorPicker({
                            color: hexColor(form.color),
                            onSelect: color =>
                                onChange({ ...form, color: hexToRgb(color) }),
                        })
                    }
                />
            </TableRowGroup>
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.roles.icon')}
                    arrow
                    onPress={showUnavailable}
                />
            </TableRowGroup>
            <TableRowGroup>
                <TableSwitchRow
                    label={t('serverSettings.roles.hoist')}
                    subLabel={t('serverSettings.roles.hoistDescription')}
                    value={form.hoist}
                    onValueChange={hoist => onChange({ ...form, hoist })}
                />
                <TableSwitchRow
                    label={t('serverSettings.roles.mentionable')}
                    value={form.mentionable}
                    onValueChange={mentionable =>
                        onChange({ ...form, mentionable })
                    }
                />
            </TableRowGroup>
            <DeleteRoleRow guildId={guildId} role={role} />
        </RolePage>
    )
}

/** GuildSettingsRoleEdit's delete row: a confirm, then deletes the role and goes back. */
function DeleteRoleRow({ guildId, role }: { guildId: string; role: Role }) {
    const session = useSession()
    const navigation = useNavigation()
    const confirm = () =>
        showConfirmModal({
            key: 'delete-role',
            title: t('serverSettings.roles.deleteRoleTitle', {
                name: role.name ?? '',
            }),
            content: t('serverSettings.roles.deleteRoleBody'),
            confirmText: t('serverSettings.roles.deleteRole'),
            onConfirm: async () => {
                try {
                    await deleteRole(session, guildId, role.id)
                    navigation.goBack()
                } catch (error) {
                    log.warn('Could not delete the role', error)
                    showToast({
                        key: 'server-settings-roles-error',
                        variant: 'critical',
                        content: t('serverSettings.saveError'),
                    })
                }
            },
        })
    return (
        <TableRowGroup>
            <TableRow
                variant="danger"
                label={t('serverSettings.roles.deleteRole')}
                icon={<TableRowIcon name="TrashIcon" variant="danger" />}
                onPress={confirm}
            />
        </TableRowGroup>
    )
}

const styles = StyleSheet.create(theme => ({
    swatch: (color: string) => ({
        width: SWATCH_SIZE,
        height: SWATCH_SIZE,
        borderRadius: theme.radii.round,
        backgroundColor: color,
    }),
}))
