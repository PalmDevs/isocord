import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import { t } from '../../../i18n'
import { PermissionList } from '../shared/PermissionList'
import { PERMISSION_BITS, PERMISSION_GROUPS } from './permissionGroups'
import { RolePage } from './RolePage'
import type { PermissionSection } from '../shared/PermissionList'

/** The role editor's groups, with their titles and descriptions. */
const sectionsOf = (): PermissionSection[] =>
    PERMISSION_GROUPS.map(group => ({
        title: t(group.title),
        items: group.permissions.map(name => ({
            name,
            bit: PERMISSION_BITS[name],
            title: t(`serverSettings.roles.permission.${name}.title`),
            description: t(
                `serverSettings.roles.permission.${name}.description`,
            ),
        })),
    }))

/**
 * GuildSettingsRoleEditPermissions: a search field, then a switch for each permission, in groups. A permission
 * the user does not hold cannot be given (an administrator or the owner holds them all). No templates.
 */
export function RolePermissions({
    permissions,
    mine,
    onChange,
}: {
    /** The role's bits. */
    permissions: bigint
    /** The user's bits. */
    mine: bigint
    onChange: (permissions: bigint) => void
}) {
    return (
        <RolePage>
            <PermissionList
                sections={sectionsOf()}
                renderRow={({ name, bit, title, description }) => (
                    <TableSwitchRow
                        key={name}
                        label={title}
                        subLabel={description}
                        value={(permissions & bit) !== 0n}
                        disabled={(mine & bit) === 0n}
                        onValueChange={on =>
                            onChange(
                                on ? permissions | bit : permissions & ~bit,
                            )
                        }
                    />
                )}
            />
        </RolePage>
    )
}
