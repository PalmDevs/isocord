import { View } from 'react-native'
import { toggled } from '../../../core/arrays'
import { useSession } from '../../../core/react'
import { TableRowGroupTitle } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { RoleTags } from '../../userProfile/RoleTags'
import { assignableRoles } from './hierarchy'
import type { Guild } from '../../../stores/guilds'

/** The roles the user may assign, below their highest role, as toggled tags. Other roles of the member stay. */
export function MemberRolesSection({
    guild,
    roles,
    onChange,
}: {
    guild: Guild
    roles: string[]
    onChange: (roles: string[]) => void
}) {
    const session = useSession()
    return (
        <View>
            <TableRowGroupTitle title={t('serverSettings.roles')} />
            <RoleTags
                roles={assignableRoles(guild, session.userId)}
                label={t('serverSettings.roles')}
                selectedIds={roles}
                onToggle={id => onChange(toggled(roles, id))}
            />
        </View>
    )
}
