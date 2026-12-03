import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { fieldErrors } from '../../../core/api/auth'
import { DEFAULT_ROLE_COLOR } from '../../../core/discord/roles'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { t } from '../../../i18n'
import { updateRole } from '../../../stores/roleActions'
import { showToast } from '../../toasts'
import type { Role } from '../../../stores/guilds'
import type { RoleEdit } from '../../../stores/roleActions'

const log = logger('ServerSettings')

/** The fields of the role's form, shared by its Display and Permissions tabs. */
export interface RoleForm {
    name: string
    color: number
    hoist: boolean
    mentionable: boolean
    permissions: bigint
}

export const formOf = (role: Role): RoleForm => ({
    name: role.name ?? '',
    color: role.colors?.primary_color || role.color || DEFAULT_ROLE_COLOR,
    hoist: role.hoist ?? false,
    mentionable: role.mentionable ?? false,
    permissions: BigInt(role.permissions),
})

/** The fields of the form that differ from the role. */
function changesOf(role: Role, form: RoleForm): RoleEdit {
    const held = formOf(role)
    const edit: RoleEdit = {}
    if (form.name.trim() !== held.name) edit.name = form.name.trim()
    if (form.color !== held.color) edit.color = form.color
    if (form.hoist !== held.hoist) edit.hoist = form.hoist
    if (form.mentionable !== held.mentionable)
        edit.mentionable = form.mentionable
    if (form.permissions !== held.permissions)
        edit.permissions = form.permissions.toString()
    return edit
}

/** handleSaveRole: PATCHes the changed fields and goes back. GUILD_ROLE_UPDATE brings the result to the store. */
export function useSaveRole(guildId: string, role: Role, form: RoleForm) {
    const session = useSession()
    const navigation = useNavigation()
    const [submitting, setSubmitting] = useState(false)
    const [nameError, setNameError] = useState<string>()
    const edit = changesOf(role, form)
    const save = async () => {
        setSubmitting(true)
        try {
            await updateRole(session, guildId, role.id, edit)
            navigation.goBack()
            showToast({ content: t('serverSettings.saved') })
        } catch (error) {
            log.warn('Could not save the role', error)
            const { name, ...other } = fieldErrors(error)
            setNameError(name)
            showToast({
                key: 'server-settings-roles-error',
                variant: 'critical',
                content:
                    Object.values(other)[0] ?? t('serverSettings.saveError'),
            })
        } finally {
            setSubmitting(false)
        }
    }
    return {
        save,
        submitting,
        nameError,
        hasChanges: Object.keys(edit).length > 0 && form.name.trim() !== '',
    }
}
