import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { navigateRoot } from '../../../core/rootNavigation'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { InlineNotice } from '../../../design/components/InlineNotice'
import {
    BottomSheet,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import {
    hideActionSheet,
    openActionSheet,
} from '../../../design/components/sheets/sheetStore'
import { RowButton } from '../../../design/components/table/RowButton'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { useChannelPermissions } from '../../../stores/permissions'
import { CHANNEL_SETTINGS_ROUTES } from '../routes'
import { AccessMemberRow, AccessRoleRow } from './AccessRow'
import { openAddAccess } from './AddAccessSheet'
import { accessRoles } from './accessRows'
import { confirmDeleteOverwrite } from './overwriteActions'
import { useAccessMembers } from './useAccessMembers'
import type { Guild } from '../../../stores/guilds'
import type { GuildChannel } from './useOverwriteChannel'

const sheetKey = (channelId: string) => `channel-members-${channelId}`

/** Opens who can access a private channel (ChannelPermissionsUtils.openChannelMembersActionSheet). */
export function openChannelMembersSheet(channelId: string): void {
    openActionSheet(
        sheetKey(channelId),
        <ChannelMembersSheet channelId={channelId} />,
    )
}

/** The header's gear: the channel's permissions settings (handleSettingPressed). */
function SettingsButton({ channelId }: { channelId: string }) {
    return (
        <RipplePressable
            borderless
            accessibilityRole="button"
            accessibilityLabel={t('channelSettings.title')}
            hitSlop={8}
            onPress={() => {
                hideActionSheet(sheetKey(channelId))
                navigateRoot(CHANNEL_SETTINGS_ROUTES.channelPermissions, {
                    channelId,
                })
            }}
        >
            <Icon name="SettingsIcon" color="INTERACTIVE_ICON_DEFAULT" />
        </RipplePressable>
    )
}

/** The sections: "Roles – n" then "Members – n", with a remove button under Manage Roles. */
function AccessSections({
    guild,
    channel,
    canManage,
}: {
    guild: Guild
    channel: GuildChannel
    canManage: boolean
}) {
    const session = useSession()
    const roles = accessRoles(guild, channel)
    const { sortedIds, nameOf } = useAccessMembers(guild, channel)
    const remove = (id: string, name: string) =>
        canManage
            ? () => confirmDeleteOverwrite(session, channel.id, id, name)
            : undefined
    const title = (
        key: 'channelPermissions.roles' | 'members.members',
        count: number,
    ) =>
        t('channelPermissions.sectionCount', {
            sectionTitle: t(key),
            numberOfItems: count,
        })
    return (
        <>
            <TableRowGroup
                title={title('channelPermissions.roles', roles.length)}
                hasIcons
            >
                {roles.map(({ role, admin }) => (
                    <AccessRoleRow
                        key={role.id}
                        role={role}
                        admin={admin}
                        onRemove={remove(role.id, role.name ?? '')}
                    />
                ))}
            </TableRowGroup>
            <TableRowGroup
                title={title('members.members', sortedIds.length)}
                hasIcons
            >
                {sortedIds.map(id => (
                    <AccessMemberRow
                        key={id}
                        userId={id}
                        guildId={guild.id}
                        ownerId={guild.ownerId}
                        onRemove={remove(id, nameOf(id))}
                    />
                ))}
            </TableRowGroup>
        </>
    )
}

/**
 * ChannelMembersActionSheet: who can access a private channel, its roles then its members. Manage Roles adds the
 * settings gear, "Add members or roles" and the remove buttons. Without it a notice says so.
 */
function ChannelMembersSheet({ channelId }: { channelId: string }) {
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const guild = useSessionStore(guildsStore, state =>
        channel?.guild_id ? state.guilds[channel.guild_id] : undefined,
    )
    const permissions = useChannelPermissions(channelId)
    if (!channel?.guild_id || !guild) return null
    const guildChannel = channel as GuildChannel
    const canManage = (permissions & Permission.MANAGE_ROLES) !== 0n
    return (
        <BottomSheet
            scrollable
            startExpanded
            header={
                <BottomSheetTitleHeader
                    title={t('channelPermissions.whoCanAccess')}
                    subtitle={`#${channel.name ?? ''}`}
                    trailing={
                        canManage && <SettingsButton channelId={channelId} />
                    }
                />
            }
        >
            <View style={styles.container}>
                {canManage ? (
                    <RowButton
                        icon="GroupPlusIcon"
                        label={t('channelPermissions.addMembersOrRoles')}
                        onPress={() => openAddAccess(guildChannel)}
                    />
                ) : (
                    <InlineNotice
                        message={t('channelPermissions.manageRolesNotice')}
                    />
                )}
                <AccessSections
                    guild={guild}
                    channel={guildChannel}
                    canManage={canManage}
                />
            </View>
        </BottomSheet>
    )
}

const styles = StyleSheet.create(theme => ({
    container: { paddingHorizontal: theme.space.PX_16, gap: theme.space.PX_12 },
}))
