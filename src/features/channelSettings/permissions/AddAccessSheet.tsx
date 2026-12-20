import { useState } from 'react'
import { toggled } from '../../../core/arrays'
import { OverwriteType, Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { FormCheckbox } from '../../../design/components/Forms'
import { SearchField } from '../../../design/components/inputs/SearchField'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import {
    TableRow,
    TableRowArrow,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { membersStore } from '../../../stores/members'
import { usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { MemberRow } from '../../search/members/MemberRow'
import { MemberPlaceholderCard } from '../../serverSettings/members/MemberList'
import { RoleIcon } from '../../serverSettings/roles/RoleRow'
import { sortRoles } from '../../serverSettings/roles/rolesOrder'
import { AlertBody } from '../AlertBody'
import { addAccess } from './overwriteActions'
import { hasAccess } from './overwrites'
import { matchMembers, useMemberQuery } from './useMemberQuery'
import { WarningNote } from './WarningNote'
import type { Guild, Role } from '../../../stores/guilds'
import type { GuildChannel } from './useOverwriteChannel'

const SHEET_KEY = 'channel-add-access'
/** Placeholder member rows while the search is out: a few, as the sheet is short. */
const PLACEHOLDER_ROWS = 3

export const isAdmin = (role: Role) =>
    (BigInt(role.permissions) & Permission.ADMINISTRATOR) !== 0n

const hasOverwrite = (channel: GuildChannel, id: string) =>
    channel.permission_overwrites?.some(overwrite => overwrite.id === id) ??
    false

/** How the sheet lists and picks roles and members. */
interface Picker {
    /** Leaves a role out of the list. */
    skipRole: (role: Role) => boolean
    /** Leaves a member out of the list. */
    skipMember: (userId: string) => boolean
    /** Ticked rows, or undefined when a tap picks one row at once. */
    ticked?: (id: string) => boolean
    onPress: (id: string, type: number) => void
}

/** EasyChannelPermissionSettings' Add members or roles row: AddMembersActionSheet. Ticked ones get access on Add. */
export function openAddAccess(channel: GuildChannel): void {
    openActionSheet(SHEET_KEY, <AddAccessSheet channelId={channel.id} />, {
        stackingBehavior: 'stack',
    })
}

/**
 * The Advanced View's New Permission row. Ours: this sheet in place of the reference's Add role and Add member
 * screens (ChannelSettingsPermissionsList). A tap closes it and hands the role or member to `onPick`.
 */
export function openNewPermission(
    channel: GuildChannel,
    onPick: (id: string, type: number) => void,
): void {
    openActionSheet(
        SHEET_KEY,
        <AddAccessSheet channelId={channel.id} onPick={onPick} />,
        { stackingBehavior: 'stack' },
    )
}

/** The roles and members ticked in the picker. */
export function useTickedAccess() {
    const [roleIds, setRoleIds] = useState<string[]>([])
    const [userIds, setUserIds] = useState<string[]>([])
    return {
        roleIds,
        userIds,
        ticked: (id: string) => roleIds.includes(id) || userIds.includes(id),
        onPress: (id: string, type: number) =>
            type === OverwriteType.ROLE
                ? setRoleIds(ids => toggled(ids, id))
                : setUserIds(ids => toggled(ids, id)),
    }
}

/** getRolesRows: the roles the picker keeps whose name holds `query`. */
const matchRoles = (guild: Guild, query: string, picker: Picker) => {
    const needle = query.trim().toLowerCase()
    return sortRoles(guild).filter(
        role =>
            !picker.skipRole(role) &&
            (role.name ?? '').toLowerCase().includes(needle),
    )
}

/** A row's checkbox while ticking, or an arrow when a tap picks it. */
function RowTrailing({ checked }: { checked: boolean | undefined }) {
    return checked === undefined ? (
        <TableRowArrow />
    ) : (
        <FormCheckbox checked={checked} />
    )
}

function AddAccessBody({
    guild,
    query,
    picker,
}: {
    guild: Guild
    query: string
    picker: Picker
}) {
    const fetching = useMemberQuery(guild.id, query)
    const members = useSessionStore(
        membersStore,
        state => state.members[guild.id],
    )
    const users = useSessionStore(usersStore, state => state.users)
    const roles = matchRoles(guild, query, picker)
    const nameOf = useNameOf(guild.id)
    const memberIds = matchMembers(
        members,
        users,
        query,
        picker.skipMember,
        nameOf,
    )
    if (!fetching && roles.length === 0 && memberIds.length === 0)
        return (
            <AlertBody
                textKey="channelPermissions.noResults"
                values={{ query }}
            />
        )
    return (
        <>
            {roles.length > 0 && (
                <TableRowGroup title={t('serverSettings.roles')} hasIcons>
                    {roles.map(role => {
                        const checked = picker.ticked?.(role.id)
                        return (
                            <TableRow
                                key={role.id}
                                icon={<RoleIcon role={role} />}
                                label={role.name ?? ''}
                                accessibilityRole={
                                    checked === undefined
                                        ? 'button'
                                        : 'checkbox'
                                }
                                accessibilityState={{ checked }}
                                trailing={<RowTrailing checked={checked} />}
                                onPress={() =>
                                    picker.onPress(role.id, OverwriteType.ROLE)
                                }
                            />
                        )
                    })}
                </TableRowGroup>
            )}
            {fetching ? (
                <MemberPlaceholderCard count={PLACEHOLDER_ROWS} start />
            ) : (
                memberIds.length > 0 && (
                    <TableRowGroup title={t('serverSettings.members')}>
                        {memberIds.map(id => {
                            const checked = picker.ticked?.(id)
                            return (
                                <MemberRow
                                    key={id}
                                    userId={id}
                                    guildId={guild.id}
                                    ownerId={guild.ownerId}
                                    subLabel={users[id]?.username}
                                    checked={checked}
                                    trailing={<RowTrailing checked={checked} />}
                                    onPress={() =>
                                        picker.onPress(id, OverwriteType.MEMBER)
                                    }
                                />
                            )
                        })}
                    </TableRowGroup>
                )
            )}
        </>
    )
}

/** AddMembersBody: the search field over the matching roles and members. */
export function AccessPicker({
    guild,
    picker,
}: {
    guild: Guild
    picker: Picker
}) {
    const [query, setQuery] = useState('')
    const everyoneAdmin =
        (BigInt(guild.roles[guild.id]?.permissions ?? 0) &
            Permission.ADMINISTRATOR) !==
        0n
    return (
        <>
            <SearchField
                value={query}
                onChangeText={setQuery}
                placeholder={t('channelPermissions.searchRolesAndMembers')}
            />
            {everyoneAdmin && (
                <WarningNote text={t('channelPermissions.everyoneAdmin')} />
            )}
            <AddAccessBody guild={guild} query={query} picker={picker} />
        </>
    )
}

/**
 * AddMembersActionSheet: a search over roles and members. Without `onPick` the ones ticked get access on Add.
 * With it, a tap picks a role or member without an overwrite (admins and the owner included).
 */
function AddAccessSheet({
    channelId,
    onPick,
}: {
    channelId: string
    onPick?: (id: string, type: number) => void
}) {
    const session = useSession()
    const close = useCloseSheet()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    ) as GuildChannel | undefined
    const guild = useSessionStore(guildsStore, state =>
        channel ? state.guilds[channel.guild_id] : undefined,
    )
    const { roleIds, userIds, ticked, onPress } = useTickedAccess()
    const [adding, setAdding] = useState(false)
    if (!channel || !guild) return null
    const none = roleIds.length === 0 && userIds.length === 0
    const add = async () => {
        setAdding(true)
        try {
            await addAccess(session, channel, roleIds, userIds)
            close()
        } catch {
            setAdding(false)
        }
    }
    const picker: Picker = onPick
        ? {
              skipRole: role => hasOverwrite(channel, role.id),
              skipMember: id => hasOverwrite(channel, id),
              onPress: (id, type) => {
                  close()
                  onPick(id, type)
              },
          }
        : {
              // getRolesRows and getMembersRows: who doesn't see the channel yet.
              skipRole: role => isAdmin(role) || hasAccess(channel, role.id),
              skipMember: id => id === guild.ownerId || hasAccess(channel, id),
              ticked,
              onPress,
          }
    return (
        <ActionSheet
            scrollable
            startExpanded
            keyboardShouldPersistTaps="handled"
            header={
                <BottomSheetTitleHeader
                    title={t('channelPermissions.addMembersOrRoles')}
                    subtitle={channel.name}
                    trailing={
                        !onPick && (
                            <Button
                                size="sm"
                                text={t('channelPermissions.add')}
                                variant={none ? 'secondary' : 'primary'}
                                disabled={none}
                                loading={adding}
                                onPress={add}
                            />
                        )
                    }
                />
            }
        >
            <AccessPicker guild={guild} picker={picker} />
        </ActionSheet>
    )
}
