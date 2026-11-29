import * as Clipboard from 'expo-clipboard'
import { RelationshipType } from '../../core/discord/relationships'
import { useSession } from '../../core/react'
import { showToast } from '../../design/components/overlays/toastStore'
import { t } from '../../i18n'
import {
    unignoreUser,
    useIsIgnored,
    useRelationshipType,
} from '../../stores/relationships'
import { confirmRemoveFriend, unblockWithToast } from './relationshipActions'
import { openRestrictionConfirmation } from './safety/RestrictionConfirmationSheet'
import type { ContextMenuItemDef } from '../../design/components/overlays/ContextMenu'
import type { ProfileView } from './useProfileView'

/**
 * UserProfileOverflowMenu: the server profile switch, copy actions, Remove Friend for a friend, then ignore and block.
 * Remove Friend confirms in an alert, Ignore and Block in a sheet over the profile. Invite to Server and Apps do
 * nothing yet.
 */
export function useProfileMenu(
    view: ProfileView,
    toggleServerProfile: () => void,
    /** The server the sheet was opened in, which the switch toggles to. */
    contextGuildId: string | undefined,
): ContextMenuItemDef[] {
    const session = useSession()
    const relationship = useRelationshipType(view.user.id)
    const ignored = useIsIgnored(view.user.id)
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
        { label: t('userProfile.apps'), icon: 'AppsIcon', divider: true },
    )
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
