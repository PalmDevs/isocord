import { useState } from 'react'
import { toggled } from '../../../../core/arrays'
import { useSession } from '../../../../core/react'
import { Button } from '../../../../design/components/buttons/Button'
import { SegmentedControl } from '../../../../design/components/inputs/SegmentedControl'
import { useSegmentedControlState } from '../../../../design/components/inputs/useSegmentedControlState'
import {
    ActionSheet,
    ActionSheetFooter,
    BottomSheetTitleHeader,
} from '../../../../design/components/sheets/Sheet'
import { hideActionSheet } from '../../../../design/components/sheets/sheetStore'
import { t } from '../../../../i18n'
import { RoleTags } from '../../../userProfile/RoleTags'
import { assignableRoles } from '../hierarchy'
import { setRoleAll } from './bulkActions'
import type { Guild } from '../../../../stores/guilds'

export const BULK_ROLES_SHEET = 'server-settings-bulk-roles'

/**
 * Edit Roles for the picked members: Add role or Remove Role, the roles as toggled tags, then the button. Each role
 * goes to each member in turn.
 */
export function BulkRolesSheet({
    guild,
    userIds,
    onDone,
}: {
    guild: Guild
    userIds: string[]
    onDone: () => void
}) {
    const session = useSession()
    const [give, setGive] = useState(true)
    const [roleIds, setRoleIds] = useState<string[]>([])
    const [applying, setApplying] = useState(false)
    const tabs = useSegmentedControlState({
        items: [
            { id: 'add', label: t('serverSettings.members.addRole') },
            { id: 'remove', label: t('serverSettings.members.removeRole') },
        ],
        onSetActiveIndex: index => setGive(index === 0),
    })
    const apply = async () => {
        setApplying(true)
        for (const roleId of roleIds)
            await setRoleAll(session, guild.id, userIds, roleId, give)
        hideActionSheet(BULK_ROLES_SHEET)
        onDone()
    }
    return (
        <ActionSheet
            scrollable
            footer={
                <ActionSheetFooter>
                    <Button
                        grow
                        variant={give ? 'primary' : 'destructive'}
                        text={t(
                            give
                                ? 'serverSettings.members.addRole'
                                : 'serverSettings.members.removeRole',
                        )}
                        disabled={roleIds.length === 0}
                        loading={applying}
                        onPress={apply}
                    />
                </ActionSheetFooter>
            }
            header={
                <BottomSheetTitleHeader
                    title={t('serverSettings.members.editRoles')}
                    subtitle={t('serverSettings.members.selected', {
                        count: userIds.length,
                    })}
                />
            }
        >
            <SegmentedControl state={tabs} />
            <RoleTags
                roles={assignableRoles(guild, session.userId)}
                label={t('serverSettings.roles')}
                selectedIds={roleIds}
                onToggle={id => setRoleIds(toggled(roleIds, id))}
            />
        </ActionSheet>
    )
}
