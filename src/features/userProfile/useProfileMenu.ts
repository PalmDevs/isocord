import * as Clipboard from 'expo-clipboard'
import { TEXTUAL_CHANNEL_TYPES } from '../../core/discord/channelType'
import { CommandType } from '../../core/discord/commands'
import { RelationshipType } from '../../core/discord/relationships'
import { useSession, useSessionStore } from '../../core/react'
import { showToast } from '../../design/components/overlays/toastStore'
import { hideAllActionSheets } from '../../design/components/sheets/sheetStore'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import {
    unignoreUser,
    useIsIgnored,
    useOwnFriendNickname,
    useRelationshipType,
} from '../../stores/relationships'
import { displayName } from '../../stores/users'
import { openContextCommands } from '../chat/composer/commands/AppsSheet'
import { openFriendNicknameAlert } from './FriendNicknameAlert'
import { confirmRemoveFriend, unblockWithToast } from './relationshipActions'
import { openRestrictionConfirmation } from './safety/RestrictionConfirmationSheet'
import type { ContextMenuItemDef } from '../../design/components/overlays/ContextMenu'
import type { ProfileView } from './useProfileView'

/**
 * UserProfileOverflowMenu: the server profile switch, copy actions, the friend nickname and Remove Friend for a
 * friend, then ignore and block.
 * Remove Friend confirms in an alert, Ignore and Block in a sheet over the profile. Apps only from a chat.
 * Invite to Server does nothing yet.
 */
export function useProfileMenu(
    view: ProfileView,
    toggleServerProfile: () => void,
    /** The server the sheet was opened in, which the switch toggles to. */
    contextGuildId: string | undefined,
    /** The chat the sheet was opened from, whose user commands Apps lists. */
    channelId: string | undefined,
): ContextMenuItemDef[] {
    const session = useSession()
    const channelType = useSessionStore(channelsStore, state =>
        channelId ? state.channels[channelId]?.type : undefined,
    )
    const relationship = useRelationshipType(view.user.id)
    const ignored = useIsIgnored(view.user.id)
    const friendNickname = useOwnFriendNickname(view.user.id)
    const { id, username } = view.user
    const isNotSelf = session.userId !== id
    const blocked = relationship === RelationshipType.BLOCKED
    const copy = (text: string) => {
        Clipboard.setStringAsync(text).then(() =>
            showToast({
                key: 'profile-copied',
                content: t('chat.copiedToClipboard'),
            }),
        )
    }
    const items: ContextMenuItemDef[] = []
    if (contextGuildId)
        items.push({
            label: view.guildId
                ? t('userProfile.viewMainProfile')
                : t('userProfile.viewServerProfile'),
            icon: 'UserSquareIcon',
            action: toggleServerProfile,
        })
    if (isNotSelf)
        items.push({
            label: t('userProfile.inviteToServer'),
            icon: 'UserPlusIcon',
        })
    if (relationship === RelationshipType.FRIEND)
        items.push({
            label:
                friendNickname === undefined
                    ? t('userProfile.addFriendNickname')
                    : t('userProfile.changeFriendNickname'),
            icon: 'PencilIcon',
            onPress: () =>
                openFriendNicknameAlert(
                    id,
                    friendNickname,
                    displayName(view.user),
                ),
        })
    items.push(
        {
            label: t('userProfile.copyUsername'),
            icon: 'CopyIcon',
            onPress: () => copy(username),
        },
        {
            label: t('userProfile.copyUserId'),
            icon: 'IdIcon',
            onPress: () => copy(id),
        },
    )
    if (
        channelId &&
        channelType !== undefined &&
        TEXTUAL_CHANNEL_TYPES.has(channelType)
    )
        items.push({
            label: t('userProfile.apps'),
            icon: 'AppsIcon',
            onPress: () => {
                hideAllActionSheets()
                openContextCommands(channelId, CommandType.USER, id)
            },
        })
    const last = items.at(-1)
    if (last) last.divider = true
    if (relationship === RelationshipType.FRIEND)
        items.push({
            label: t('userProfile.removeFriend'),
            icon: 'UserMinusIcon',
            variant: 'destructive',
            onPress: () => confirmRemoveFriend(session, id, view.name),
        })
    // A blocked user can be neither ignored nor unignored here.
    if (!blocked && isNotSelf)
        items.push({
            label: ignored
                ? t('userProfile.unignore')
                : t('userProfile.ignore'),
            icon: 'EyeSlashIcon',
            onPress: () =>
                ignored
                    ? unignoreUser(session, id)
                    : openRestrictionConfirmation('ignore', id, view.name),
        })
    if (isNotSelf)
        items.push({
            label: blocked ? t('userProfile.unblock') : t('userProfile.block'),
            icon: 'DenyIcon',
            variant: 'destructive',
            onPress: () =>
                blocked
                    ? unblockWithToast(session, id, view.name)
                    : openRestrictionConfirmation('block', id, view.name),
        })
    return items
}
