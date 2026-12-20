import { useState } from 'react'
import { logger } from '../../../core/log'
import { useSession, useSessionStore } from '../../../core/react'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { SearchField } from '../../../design/components/inputs/SearchField'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { membersStore, requestMembers } from '../../../stores/members'
import { setCached, useCachedRequest } from '../../../stores/requestCache'
import {
    fetchRoleMemberIds,
    roleMemberIdsKey,
    setMemberRoles,
} from '../../../stores/roleActions'
import { usersStore } from '../../../stores/users'
import { AlertBody } from '../../channelSettings/AlertBody'
import { useNameOf } from '../../names/names'
import {
    MemberPlaceholderRows,
    useScreenRowCount,
} from '../../search/members/MemberListLoading'
import { MemberRow } from '../../search/members/MemberRow'
import { showToast } from '../../toasts'
import { openAddMembers } from './AddMembersSheet'
import { MissingMembersNote } from './MissingMembersNote'
import { RolePage } from './RolePage'
import type { Role } from '../../../stores/guilds'

const log = logger('ServerSettings')

/** GuildSettingsRoleMembers: a search field, a row that adds members, then the role's members with remove buttons. */
export function RoleMembers({
    guildId,
    role,
}: {
    guildId: string
    role: Role
}) {
    const session = useSession()
    const loadingRows = useScreenRowCount()
    const [reloads, setReloads] = useState(0)
    const [query, setQuery] = useState('')
    const needle = query.trim().toLowerCase()
    const members = useSessionStore(
        membersStore,
        state => state.members[guildId],
    )
    const users = useSessionStore(usersStore, state => state.users)
    const nameOf = useNameOf(guildId)

    const ids = useCachedRequest(
        roleMemberIdsKey(role.id),
        async () => {
            const result = await fetchRoleMemberIds(session, guildId, role.id)
            requestMembers(session, guildId, result)
            return result
        },
        {
            // Asks again after members are added.
            refresh: reloads,
            onError: error =>
                log.warn('Could not load the role members', error),
        },
    )

    const remove = async (userId: string) => {
        const roles = members?.[userId]?.roles.filter(id => id !== role.id)
        if (!roles) return
        try {
            await setMemberRoles(session, guildId, userId, roles)
            setCached<string[]>(session, roleMemberIdsKey(role.id), held =>
                (held ?? []).filter(id => id !== userId),
            )
        } catch (error) {
            log.warn('Could not remove the member', error)
            showToast({
                key: 'server-settings-roles-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        }
    }
    const confirmRemove = (userId: string, name: string) =>
        showConfirmModal({
            key: 'role-remove-member',
            title: t('serverSettings.roles.removeMember'),
            content: (
                <AlertBody
                    textKey="serverSettings.roles.removeMemberBody"
                    values={{ username: name, roleName: role.name ?? '' }}
                />
            ),
            confirmText: t('common.remove'),
            onConfirm: () => remove(userId),
        })

    return (
        <RolePage>
            <SearchField
                placeholder={t('serverSettings.roles.searchMembers')}
                value={query}
                onChangeText={setQuery}
            />
            {ids && (
                <MissingMembersNote
                    guildId={guildId}
                    roleId={role.id}
                    shown={ids.length}
                />
            )}
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.roles.addMembers')}
                    icon={<TableRowIcon name="UserPlusIcon" />}
                    onPress={() =>
                        openAddMembers({
                            guildId,
                            roleId: role.id,
                            onAdded: () => setReloads(count => count + 1),
                        })
                    }
                />
                {!ids && <MemberPlaceholderRows count={loadingRows} />}
                {ids?.flatMap(id => {
                    const user = users[id]
                    // Not loaded yet: MemberRow draws a placeholder.
                    if (!user)
                        return needle
                            ? []
                            : [
                                  <MemberRow
                                      key={id}
                                      userId={id}
                                      guildId={guildId}
                                  />,
                              ]
                    const name = nameOf(user, members?.[id]?.nick)
                    if (
                        needle &&
                        !name.toLowerCase().includes(needle) &&
                        !user.username.toLowerCase().includes(needle)
                    )
                        return []
                    return [
                        <MemberRow
                            key={id}
                            userId={id}
                            guildId={guildId}
                            subLabel={user.username}
                            trailing={
                                <IconButton
                                    icon="XSmallIcon"
                                    variant="icon-only"
                                    size="sm"
                                    accessibilityLabel={t(
                                        'serverSettings.roles.removeMember',
                                    )}
                                    onPress={() => confirmRemove(id, name)}
                                />
                            }
                        />,
                    ]
                })}
            </TableRowGroup>
        </RolePage>
    )
}
