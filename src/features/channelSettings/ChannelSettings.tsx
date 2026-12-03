import { useNavigation } from '@react-navigation/native'
import {
    ChannelType,
    WEBHOOK_CHANNEL_TYPES,
} from '../../core/discord/channelType'
import { HelpdeskArticle, helpArticleUrl } from '../../core/discord/helpdesk'
import { Permission } from '../../core/discord/permissions'
import { logger } from '../../core/log'
import { openLink } from '../../core/openLink'
import { useSession } from '../../core/react'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { Text } from '../../design/components/Text'
import { TableSwitchRow } from '../../design/components/table/TableControlRows'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { deleteChannel } from '../../stores/channels/channelActions'
import { openIntegrations } from '../integrationSettings'
import { showToast } from '../toasts'
import { AlertBody } from './AlertBody'
import { openChannelInvites, openChannelPermissions } from './routes'
import type { Session } from '../../core/session'
import type { Channel } from '../../stores/channels/channels'

const log = logger('ChannelSettings')

/** ChannelSettingsOverview's renderAnnouncement: switches the channel between text and announcement. */
export function AnnouncementSetting({
    announcement,
    onChange,
}: {
    announcement: boolean
    onChange: (announcement: boolean) => void
}) {
    return (
        <TableRowGroup
            description={
                // One Text so the plain parts need no raw text wrapper. Matches TableRowGroup's description style.
                <Text variant="text-sm/normal" color="TEXT_SUBTLE">
                    {`${t('channelSettings.announcementFollow')} `}
                    <Text
                        variant="text-sm/normal"
                        color="TEXT_LINK"
                        onPress={() =>
                            openLink(
                                helpArticleUrl(
                                    HelpdeskArticle.ANNOUNCEMENT_CHANNELS,
                                ),
                            )
                        }
                    >
                        {t('channelSettings.announcementLearnMore')}
                    </Text>
                    {`\n\n${t('channelSettings.announcementProfile')}`}
                </Text>
            }
        >
            <TableSwitchRow
                label={t('channelSettings.announcementChannel')}
                value={announcement}
                onValueChange={onChange}
            />
        </TableRowGroup>
    )
}

/** ChannelSettingsOverview's renderPermissions: the row to the permissions of a channel or category. */
export function PermissionsRow({ channel }: { channel: Channel }) {
    const navigation = useNavigation()
    return (
        <TableRowGroup
            hasIcons
            helperText={t('channelSettings.permissionsHelper')}
        >
            <TableRow
                icon={<TableRowIcon name="ShieldUserIcon" />}
                label={t(
                    channel.type === ChannelType.GUILD_CATEGORY
                        ? 'channelSettings.categoryPermissions'
                        : 'channelSettings.channelPermissions',
                )}
                arrow
                onPress={() => openChannelPermissions(navigation, channel.id)}
            />
        </TableRowGroup>
    )
}

/** renderCommonSettingsSection's Invites row: opens the channel's invites. */
export function InvitesRow({ channel }: { channel: Channel }) {
    const navigation = useNavigation()
    return (
        <TableRowGroup hasIcons>
            <TableRow
                icon={<TableRowIcon name="LinkIcon" />}
                label={t('channelSettings.invites')}
                arrow
                onPress={() => openChannelInvites(navigation, channel.id)}
            />
        </TableRowGroup>
    )
}

/**
 * renderUncommonSettingsSection's Integrations row, for who manages webhooks in a channel that can hold them
 * (canManageWebhooks). Ours: no linked lobbies.
 */
export function IntegrationsRow({
    channel,
    permissions,
}: {
    channel: Channel
    permissions: bigint
}) {
    const navigation = useNavigation()
    if (
        !channel.guild_id ||
        !WEBHOOK_CHANNEL_TYPES.has(channel.type) ||
        (permissions & Permission.MANAGE_WEBHOOKS) !==
            Permission.MANAGE_WEBHOOKS
    )
        return null
    const guildId = channel.guild_id
    return (
        <TableRowGroup hasIcons>
            <TableRow
                icon={<TableRowIcon name="PuzzlePieceIcon" />}
                label={t('integrations.title')}
                arrow
                onPress={() =>
                    openIntegrations(navigation, {
                        guildId,
                        channelId: channel.id,
                    })
                }
            />
        </TableRowGroup>
    )
}

/** ChannelSettingsOverview's handleDeleteChannel alert. The screen leaves once the channel is gone. */
function confirmDeleteChannel(session: Session, channel: Channel): void {
    showConfirmModal({
        key: 'delete-channel',
        // showDeleteAlert titles a category "Delete Channel" too.
        title: t('channelSettings.deleteChannel'),
        content: (
            <AlertBody
                textKey="threadActions.deleteThreadBody"
                values={{ channelName: channel.name ?? '' }}
            />
        ),
        confirmText: t('threadActions.yes'),
        cancelText: t('threadActions.no'),
        onConfirm: async () => {
            try {
                await deleteChannel(session, channel.id)
            } catch (error) {
                log.warn('Could not delete the channel', error)
                showToast({
                    key: 'delete-channel-error',
                    variant: 'critical',
                    content: t('channelSettings.saveError'),
                })
            }
        },
    })
}

const deleteKey = (channel: Channel) =>
    channel.type === ChannelType.GUILD_CATEGORY
        ? 'channelSettings.deleteCategory'
        : 'channelSettings.deleteChannel'

/** ChannelSettingsOverview's renderDeleteButton for a channel or category. The screen already needs MANAGE_CHANNELS. */
export function DeleteChannelRow({ channel }: { channel: Channel }) {
    const session = useSession()
    return (
        <TableRowGroup hasIcons>
            <TableRow
                variant="danger"
                icon={<TableRowIcon name="TrashIcon" variant="danger" />}
                label={t(deleteKey(channel))}
                onPress={() => confirmDeleteChannel(session, channel)}
            />
        </TableRowGroup>
    )
}
