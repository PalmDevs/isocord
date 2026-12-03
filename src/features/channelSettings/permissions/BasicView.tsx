import { useEffect, useState } from 'react'
import { ChannelType } from '../../../core/discord/channelType'
import { Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { guildsStore } from '../../../stores/guilds'
import { membersStore, requestMembers } from '../../../stores/members'
import { displayName, usersStore } from '../../../stores/users'
import { RolePage } from '../../serverSettings/roles/RolePage'
import { AccessMemberRow, AccessRoleRow } from './AccessRow'
import { openAddAccess } from './AddAccessSheet'
import { accessMemberIds, accessRoles } from './accessRows'
import { confirmDeleteOverwrite, confirmSetPrivate } from './overwriteActions'
import { isPrivateChannel } from './overwrites'
import { WarningNote } from './WarningNote'
import type { Guild } from '../../../stores/guilds'
import type { GuildChannel } from './useOverwriteChannel'

/** The private switch's helper: a category's, a voice channel's, or a text channel's. */
const privateDescription = (type: number) =>
    t(
        type === ChannelType.GUILD_CATEGORY
            ? 'channelPermissions.privateCategoryDescription'
            : type === ChannelType.GUILD_VOICE
              ? 'channelPermissions.privateVoiceDescription'
              : 'channelPermissions.privateChannelDescription',
    )

/** The private switch, which asks before it flips @everyone's access. Shows the new value while it asks. */
function PrivateSwitch({ channel }: { channel: GuildChannel }) {
    const session = useSession()
    const [pending, setPending] = useState<boolean>()
    const isPrivate = isPrivateChannel(channel)
    return (
        <TableRowGroup description={privateDescription(channel.type)}>
            <TableSwitchRow
                label={t(
                    channel.type === ChannelType.GUILD_CATEGORY
                        ? 'channelPermissions.privateCategory'
                        : 'channelPermissions.privateChannel',
                )}
                value={pending ?? isPrivate}
                disabled={pending !== undefined}
                onValueChange={next => {
                    setPending(next)
                    confirmSetPrivate(session, channel, next, () =>
                        setPending(undefined),
                    )
                }}
            />
        </TableRowGroup>
    )
}

/** The heads-up under the switch, when @everyone is an administrator or can't view channels at all. */
function EveryoneWarning({
    guild,
    channel,
}: {
    guild: Guild
    channel: GuildChannel
}) {
    const everyone = BigInt(guild.roles[guild.id]?.permissions ?? 0)
    if (everyone & Permission.ADMINISTRATOR)
        return <WarningNote text={t('channelPermissions.everyoneAdmin')} />
    if (!(everyone & Permission.VIEW_CHANNEL) && !isPrivateChannel(channel))
        return <WarningNote text={t('channelPermissions.everyoneCantView')} />
    return null
}

/** "Who can access": the roles, then the members, each with a remove button. */
function AccessList({
    guild,
    channel,
}: {
    guild: Guild
    channel: GuildChannel
}) {
    const session = useSession()
    const users = useSessionStore(usersStore, state => state.users)
    const members = useSessionStore(
        membersStore,
        state => state.members[guild.id],
    )
    const roles = accessRoles(guild, channel)
    const memberIds = accessMemberIds(guild, channel)
    const nameOf = (id: string) => {
        const user = users[id]
        return user ? displayName(user, members?.[id]?.nick) : ''
    }
    // RowType order: the owner, then the members by name.
    const sortedIds = [
        guild.ownerId,
        ...memberIds.sort((a, b) =>
            nameOf(a).toLowerCase().localeCompare(nameOf(b).toLowerCase()),
        ),
    ]
    const idsKey = [guild.ownerId, ...memberIds].join()
    // useGetOrFetchChannelOverwriteUsers: the members not loaded yet.
    useEffect(() => {
        requestMembers(session, guild.id, idsKey.split(','))
    }, [session, guild.id, idsKey])
    const remove = (id: string, name: string) =>
        confirmDeleteOverwrite(session, channel.id, id, name)
    return (
        <>
            <TableRowGroup
                title={t('channelPermissions.whoCanAccess')}
                hasIcons
            >
                {roles.length === 0 ? (
                    <TableRow
                        label={t('channelPermissions.noRoles')}
                        disabled
                    />
                ) : (
                    roles.map(({ role, admin }) => (
                        <AccessRoleRow
                            key={role.id}
                            role={role}
                            admin={admin}
                            onRemove={() => remove(role.id, role.name ?? '')}
                        />
                    ))
                )}
            </TableRowGroup>
            <TableRowGroup hasIcons>
                {sortedIds.map(id => (
                    <AccessMemberRow
                        key={id}
                        userId={id}
                        guildId={guild.id}
                        ownerId={guild.ownerId}
                        onRemove={() => remove(id, nameOf(id))}
                    />
                ))}
            </TableRowGroup>
        </>
    )
}

/** EasyChannelPermissionSettings' ChannelPermissionSettingsBasicView. */
export function BasicView({ channel }: { channel: GuildChannel }) {
    const guild = useSessionStore(
        guildsStore,
        state => state.guilds[channel.guild_id],
    )
    if (!guild) return null
    return (
        <RolePage>
            <PrivateSwitch channel={channel} />
            <EveryoneWarning guild={guild} channel={channel} />
            <TableRowGroup hasIcons>
                <TableRow
                    icon={<TableRowIcon name="CirclePlusIcon" />}
                    label={t('channelPermissions.addMembersOrRoles')}
                    arrow
                    onPress={() => openAddAccess(channel)}
                />
            </TableRowGroup>
            <AccessList guild={guild} channel={channel} />
        </RolePage>
    )
}
