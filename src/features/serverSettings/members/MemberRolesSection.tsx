import { View } from 'react-native'
import { toggled } from '../../../core/arrays'
import { useSession } from '../../../core/react'
import { TableRowGroupTitle } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { RoleTags } from '../../userProfile/RoleTags'
import { assignableRoles, guildRoles } from './hierarchy'
import type { Guild } from '../../../stores/guilds'

/**
 * The guild's roles as toggled tags. Roles at or above the user's highest are disabled, all of them when the
 * member is not `editable`.
 */
export function MemberRolesSection({
    guild,
    roles,
    editable,
    onChange,
}: {
    guild: Guild
    roles: string[]
    editable: boolean
    onChange: (roles: string[]) => void
}) {
    const session = useSession()
    const all = guildRoles(guild)
    const assignable = new Set(
        editable ? assignableRoles(guild, session.userId).map(r => r.id) : [],
    )
    return (
        <View>
            <TableRowGroupTitle title={t('serverSettings.roles')} />
            <RoleTags
                roles={all}
                label={t('serverSettings.roles')}
                selectedIds={roles}
                disabledIds={all
                    .filter(role => !assignable.has(role.id))
                    .map(role => role.id)}
                onToggle={id => onChange(toggled(roles, id))}
            />
        </View>
    )
}
