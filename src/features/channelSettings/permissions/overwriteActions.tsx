import {
    computePermissions,
    OverwriteType,
    Permission,
} from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { t } from '../../../i18n'
import {
    deletePermissionOverwrite,
    putPermissionOverwrite,
    updateChannel,
} from '../../../stores/channels/channelActions'
import { guildsStore } from '../../../stores/guilds'
import { showToast } from '../../toasts'
import { AlertBody } from '../AlertBody'
import { everyoneAccess, grantAccess } from './overwrites'
import type { Session } from '../../../core/session'
import type { Channel } from '../../../stores/channels/channels'
import type { GuildChannel } from './useOverwriteChannel'

const log = logger('ChannelSettings')
const ERROR_TOAST = 'channel-permissions-error'

const showError = (error: unknown) => {
    log.warn('Could not change the permissions', error)
    showToast({
        key: ERROR_TOAST,
        variant: 'critical',
        content: t('serverSettings.saveError'),
    })
}

/** ChannelOverwritesItem's RemoveIcon: asks, then deletes the overwrite (clearPermissionOverwrite). */
export function confirmDeleteOverwrite(
    session: Session,
    channelId: string,
    id: string,
    name: string,
) {
    showConfirmModal({
        key: `remove-channel-overwrite-${id}`,
        title: t('channelPermissions.deleteTitle'),
        content: (
            <AlertBody
                textKey="channelPermissions.deleteBody"
                values={{ name }}
            />
        ),
        confirmText: t('channelPermissions.deleteConfirm'),
        cancelText: t('common.cancel'),
        onConfirm: async () => {
            try {
                await deletePermissionOverwrite(session, channelId, id)
                showToast({
                    content: t('channelPermissions.removedToast', { name }),
                })
            } catch (error) {
                showError(error)
            }
        },
    })
}

/** ChannelSettingsPermissionsOverview's handleClearPermissionOverwrite: the Advanced View's remove alert. */
export function confirmRemoveOverwrite(
    session: Session,
    channelId: string,
    id: string,
    name: string,
) {
    showConfirmModal({
        key: `clear-channel-overwrite-${id}`,
        title: t('channelPermissions.removeTitle', { name }),
        content: (
            <AlertBody
                textKey="channelPermissions.deleteBody"
                values={{ name }}
            />
        ),
        confirmText: t('threadActions.yes'),
        cancelText: t('threadActions.no'),
        onConfirm: async () => {
            await deletePermissionOverwrite(session, channelId, id).catch(
                showError,
            )
        },
    })
}

/**
 * EasyChannelPermissionSettings' togglePrivateChannel: flips @everyone's access. Making it private first gives the
 * user access of their own, unless they are an administrator (grantUserChannelAccess).
 */
async function setPrivate(
    session: Session,
    channel: GuildChannel,
    makePrivate: boolean,
) {
    const guild = session.get(guildsStore).getState().guilds[channel.guild_id]
    const admin =
        guild !== undefined &&
        (computePermissions(guild, undefined, session.userId) &
            Permission.ADMINISTRATOR) !==
            0n
    if (makePrivate && !admin)
        await putPermissionOverwrite(
            session,
            channel.id,
            grantAccess(channel, session.userId, OverwriteType.MEMBER),
        )
    await putPermissionOverwrite(
        session,
        channel.id,
        everyoneAccess(channel, makePrivate),
    )
}

/** onPrivateChannelSwitchChange: asks, then makes the channel private or open. `onDone` runs either way. */
export function confirmSetPrivate(
    session: Session,
    channel: GuildChannel,
    makePrivate: boolean,
    onDone: () => void,
) {
    showConfirmModal({
        key: 'channel-private',
        title: t(
            makePrivate
                ? 'channelPermissions.makePrivateTitle'
                : 'channelPermissions.makePublicTitle',
        ),
        content: (
            <AlertBody
                textKey={
                    makePrivate
                        ? 'channelPermissions.makePrivateBody'
                        : 'channelPermissions.makePublicBody'
                }
                values={{ channelName: channel.name ?? '' }}
            />
        ),
        confirmText: t('threadActions.yes'),
        cancelText: t('common.cancel'),
        onConfirm: () =>
            setPrivate(session, channel, makePrivate)
                .catch(showError)
                .finally(onDone),
        onCancel: onDone,
    })
}

/** ChannelPermissionSyncModule: asks, then gives the channel its category's overwrites (saveChannel). */
export function confirmSync(
    session: Session,
    channel: Channel,
    category: Channel,
) {
    showConfirmModal({
        key: 'sync-permissions',
        title: t('serverSettings.channels.syncTitle'),
        content: (
            <AlertBody
                textKey="serverSettings.channels.syncBody"
                values={{
                    channelName: channel.name ?? '',
                    categoryName: category.name ?? '',
                }}
            />
        ),
        confirmText: t('serverSettings.channels.sync'),
        cancelText: t('serverSettings.channels.keep'),
        onConfirm: async () => {
            await updateChannel(session, channel.id, {
                permission_overwrites: category.permission_overwrites ?? [],
            }).catch(showError)
        },
    })
}

/** AddMembersActionSheet's handleAddPressed: gives each role and member access, then says how many were added. */
export async function addAccess(
    session: Session,
    channel: GuildChannel,
    roleIds: string[],
    userIds: string[],
): Promise<void> {
    const overwrites = [
        ...roleIds.map(id => grantAccess(channel, id, OverwriteType.ROLE)),
        ...userIds.map(id => grantAccess(channel, id, OverwriteType.MEMBER)),
    ]
    try {
        for (const overwrite of overwrites)
            await putPermissionOverwrite(session, channel.id, overwrite)
    } catch (error) {
        showError(error)
        throw error
    }
    const roles = roleIds.length
    const members = userIds.length
    showToast({
        content:
            roles > 0 && members > 0
                ? t('channelPermissions.addedToast')
                : roles > 0
                  ? t(
                        roles === 1
                            ? 'channelPermissions.addedRoles.one'
                            : 'channelPermissions.addedRoles.other',
                        { count: roles },
                    )
                  : t(
                        members === 1
                            ? 'channelPermissions.addedMembers.one'
                            : 'channelPermissions.addedMembers.other',
                        { count: members },
                    ),
    })
}
