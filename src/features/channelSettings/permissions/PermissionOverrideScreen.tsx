import { useRoute } from '@react-navigation/native'
import { OverwriteType, Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../design/components/Text'
import {
    TableRow,
    TableRowTrailingText,
} from '../../../design/components/table/TableRow'
import { t } from '../../../i18n'
import { computeChannelName } from '../../../stores/channels/channelName'
import { guildsStore } from '../../../stores/guilds'
import { membersStore } from '../../../stores/members'
import {
    useChannelPermissions,
    useGuildPermissions,
} from '../../../stores/permissions'
import { displayName, usersStore } from '../../../stores/users'
import { MemberRow } from '../../search/members/MemberRow'
import { RoleIcon } from '../../serverSettings/roles/RoleRow'
import { PermissionList } from '../../serverSettings/shared/PermissionList'
import { channelPermissionSpec } from './channelPermissionSpec'
import { OverrideToggle } from './OverrideToggle'
import { stateOf } from './overwrites'
import { useOverrideDraft } from './useOverrideDraft'
import { useOverwriteChannel } from './useOverwriteChannel'
import type { PermissionOverrideParams } from '../routes'
import type { GuildChannel } from './useOverwriteChannel'

/** The role's or member's name, for the alerts. */
function useOverwriteName(channel: GuildChannel, id: string, type: number) {
    const role = useSessionStore(
        guildsStore,
        state => state.guilds[channel.guild_id]?.roles[id],
    )
    const user = useSessionStore(usersStore, state => state.users[id])
    const nick = useSessionStore(
        membersStore,
        state => state.members[channel.guild_id]?.[id]?.nick,
    )
    if (type === OverwriteType.ROLE) return role?.name ?? ''
    return user ? displayName(user, nick) : ''
}

/** The row on top: who the overrides are for, with the channel's name (DetailedGuildIdentityUserRow or the role). */
function OverwriteHeader({
    channel,
    id,
    type,
}: {
    channel: GuildChannel
    id: string
    type: number
}) {
    const users = useSessionStore(usersStore, state => state.users)
    const role = useSessionStore(
        guildsStore,
        state => state.guilds[channel.guild_id]?.roles[id],
    )
    const trailing = (
        <TableRowTrailingText text={computeChannelName(channel, users, true)} />
    )
    if (type === OverwriteType.MEMBER)
        return (
            <MemberRow
                userId={id}
                guildId={channel.guild_id}
                start
                end
                trailing={trailing}
            />
        )
    return (
        <TableRow
            start
            end
            icon={
                role && (
                    <RoleIcon role={role} everyone={id === channel.guild_id} />
                )
            }
            label={role?.name ?? ''}
            trailing={trailing}
        />
    )
}

/**
 * ChannelSettingsPermissionsOverrides' rule for a disabled override: unless the user is the owner or an
 * administrator, Manage Permissions and any permission they lack in the channel are locked.
 */
function useLockedReason(channel: GuildChannel) {
    const session = useSession()
    const ownerId = useSessionStore(
        guildsStore,
        state => state.guilds[channel.guild_id]?.ownerId,
    )
    const guildPermissions = useGuildPermissions(channel.guild_id)
    const mine = useChannelPermissions(channel.id)
    const all =
        ownerId === session.userId ||
        (guildPermissions & Permission.ADMINISTRATOR) !== 0n
    return (bit: bigint) =>
        !all && (bit === Permission.MANAGE_ROLES || (mine & bit) === 0n)
            ? t('channelPermissions.noRoleHasIt')
            : undefined
}

function OverrideForm({
    channel,
    id,
    type,
}: {
    channel: GuildChannel
    id: string
    type: number
}) {
    const name = useOverwriteName(channel, id, type)
    const { draft, set, save, submitting, hasChanges } = useOverrideDraft(
        channel,
        id,
        type,
        name,
    )
    const lockedReason = useLockedReason(channel)
    return (
        <SettingsScaffold
            title={t('channelPermissions.overrides')}
            trailing={
                <HeaderSubmit
                    label={t('settings.save')}
                    enabled={hasChanges}
                    submitting={submitting}
                    onPress={save}
                />
            }
        >
            <OverwriteHeader channel={channel} id={id} type={type} />
            <PermissionList
                sections={channelPermissionSpec(
                    channel.type,
                    id === channel.guild_id,
                )}
                renderRow={({ name: key, bit, title, description }) => {
                    const reason = lockedReason(bit)
                    return (
                        <TableRow
                            key={key}
                            label={title}
                            disabled={reason !== undefined}
                            subLabel={
                                <>
                                    <Text
                                        variant="text-xs/medium"
                                        color="TEXT_SUBTLE"
                                    >
                                        {description}
                                    </Text>
                                    {reason && (
                                        <Text
                                            variant="text-xs/medium"
                                            color="TEXT_FEEDBACK_CRITICAL"
                                        >
                                            {reason}
                                        </Text>
                                    )}
                                </>
                            }
                            trailing={
                                <OverrideToggle
                                    title={title}
                                    value={stateOf(draft, bit)}
                                    disabled={reason !== undefined}
                                    onChange={state => set(bit, state)}
                                />
                            }
                        />
                    )
                }}
            />
        </SettingsScaffold>
    )
}

/** ChannelSettingsPermissionsOverrides for the route's role or member, with one Save for every change. */
export function PermissionOverrideScreen() {
    const { channelId, id, type } = useRoute()
        .params as PermissionOverrideParams
    const channel = useOverwriteChannel(channelId)
    return channel ? (
        <OverrideForm channel={channel} id={id} type={type} />
    ) : null
}
