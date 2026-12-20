import { useNavigation } from '@react-navigation/native'
import { useEffect } from 'react'
import { OverwriteType } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import {
    TableRow,
    TableRowArrow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { membersStore, requestMembers } from '../../../stores/members'
import { usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { MemberRow } from '../../search/members/MemberRow'
import { areChannelsLocked } from '../../serverSettings/channels/channelsOrder'
import { RolePage } from '../../serverSettings/roles/RolePage'
import { RoleIcon } from '../../serverSettings/roles/RoleRow'
import { openPermissionOverride } from '../routes'
import { openNewPermission } from './AddAccessSheet'
import { memberOverwriteIds, overwriteRoles } from './accessRows'
import { confirmRemoveOverwrite, confirmSync } from './overwriteActions'
import type { Channel } from '../../../stores/channels/channels'
import type { Guild } from '../../../stores/guilds'
import type { GuildChannel } from './useOverwriteChannel'

/** The Edit mode's remove mark (CircleMinusIcon). */
const RemoveIcon = () => (
    <Icon
        name="CircleMinusIcon"
        color="ICON_FEEDBACK_CRITICAL"
        accessibilityLabel={t('common.remove')}
    />
)

/** ChannelPermissionSyncModule: whether the channel matches its category, and a row that syncs it. */
function CategorySync({
    channel,
    category,
}: {
    channel: GuildChannel
    category: Channel
}) {
    const session = useSession()
    const locked = areChannelsLocked(channel, category, channel.guild_id)
    return (
        <TableRowGroup
            title={t(
                locked
                    ? 'channelPermissions.syncedWith'
                    : 'channelPermissions.notSyncedWith',
                { categoryName: category.name ?? '' },
            )}
            hasIcons
        >
            <TableRow
                icon={<TableRowIcon name="RefreshIcon" />}
                label={t('channelPermissions.syncNow')}
                onPress={() => confirmSync(session, channel, category)}
            />
        </TableRowGroup>
    )
}

/**
 * AddPermission: the New Permission group, untitled, hidden while editing. Ours: one row to the Basic View's sheet,
 * where the reference has Add role and Add member screens. The pick opens its overrides.
 */
function AddPermission({ channel }: { channel: GuildChannel }) {
    const navigation = useNavigation()
    return (
        <TableRowGroup hasIcons>
            <TableRow
                icon={<TableRowIcon name="CirclePlusIcon" />}
                label={t('channelPermissions.addMembersOrRoles')}
                arrow
                onPress={() =>
                    openNewPermission(channel, (id, type) =>
                        openPermissionOverride(navigation, {
                            channelId: channel.id,
                            id,
                            type,
                        }),
                    )
                }
            />
        </TableRowGroup>
    )
}

/** RoleOverwrites and MemberOverwrites: a tap opens the overrides, or removes the row while editing. */
function Overwrites({
    guild,
    channel,
    editing,
}: {
    guild: Guild
    channel: GuildChannel
    editing: boolean
}) {
    const session = useSession()
    const navigation = useNavigation()
    const users = useSessionStore(usersStore, state => state.users)
    const members = useSessionStore(
        membersStore,
        state => state.members[guild.id],
    )
    const name = useNameOf(guild.id)
    const nameOf = (id: string) => {
        const user = users[id]
        return user ? name(user, members?.[id]?.nick) : ''
    }
    const memberIds = memberOverwriteIds(channel).sort((a, b) =>
        (users[a]?.username ?? '').localeCompare(users[b]?.username ?? ''),
    )
    const idsKey = memberIds.join()
    // useGetOrFetchChannelOverwriteUsers: the members not loaded yet.
    useEffect(() => {
        if (idsKey) requestMembers(session, guild.id, idsKey.split(','))
    }, [session, guild.id, idsKey])
    const open = (id: string, type: number) =>
        openPermissionOverride(navigation, { channelId: channel.id, id, type })
    const remove = (id: string, name: string) =>
        confirmRemoveOverwrite(session, channel.id, id, name)
    return (
        <>
            <TableRowGroup title={t('serverSettings.roles')} hasIcons>
                {overwriteRoles(guild, channel).map(role => {
                    const everyone = role.id === guild.id
                    const removable = editing && !everyone
                    return (
                        <TableRow
                            key={role.id}
                            icon={<RoleIcon role={role} everyone={everyone} />}
                            label={role.name ?? ''}
                            arrow={!editing}
                            trailing={removable && <RemoveIcon />}
                            onPress={
                                removable
                                    ? () => remove(role.id, role.name ?? '')
                                    : editing
                                      ? undefined
                                      : () => open(role.id, OverwriteType.ROLE)
                            }
                        />
                    )
                })}
            </TableRowGroup>
            {memberIds.length > 0 && (
                <TableRowGroup title={t('serverSettings.members')}>
                    {memberIds.map(id => (
                        <MemberRow
                            key={id}
                            userId={id}
                            guildId={guild.id}
                            ownerId={guild.ownerId}
                            subLabel={users[id]?.username}
                            trailing={
                                editing ? <RemoveIcon /> : <TableRowArrow />
                            }
                            onPress={() =>
                                editing
                                    ? remove(id, nameOf(id))
                                    : open(id, OverwriteType.MEMBER)
                            }
                        />
                    ))}
                </TableRowGroup>
            )}
        </>
    )
}

/** ChannelSettingsPermissionsOverview: the Advanced View. `editing` is the header's Edit mode. */
export function AdvancedView({
    channel,
    editing,
}: {
    channel: GuildChannel
    editing: boolean
}) {
    const guild = useSessionStore(
        guildsStore,
        state => state.guilds[channel.guild_id],
    )
    const category = useSessionStore(channelsStore, state =>
        channel.parent_id ? state.channels[channel.parent_id] : undefined,
    )
    if (!guild) return null
    return (
        <RolePage>
            {category && <CategorySync channel={channel} category={category} />}
            {!editing && <AddPermission channel={channel} />}
            <Overwrites guild={guild} channel={channel} editing={editing} />
        </RolePage>
    )
}
