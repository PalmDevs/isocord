import { showToast } from '../../../design/components/overlays/toastStore'
import { t } from '../../../i18n'
import { sendFriendRequest } from '../../../stores/relationships'
import { usersStore } from '../../../stores/users'
import { sessionNameOf } from '../../names/names'
import { openMutualsSheet } from '../../userProfile/MutualsSheet'
import {
    confirmRemoveFriend,
    unblockWithToast,
} from '../../userProfile/relationshipActions'
import { openRestrictionConfirmation } from '../../userProfile/safety/RestrictionConfirmationSheet'
import { DmLinkAction } from './chatLink'
import type { Session } from '../../../core/session'

/** ChatBeginningRowDM's buttons and mutual servers: the relationship writes of the other user in the DM. */
export function handleDmLink(
    session: Session,
    userId: string,
    action: DmLinkAction,
): void {
    const user = session.get(usersStore).getState().users[userId]
    const name = user ? sessionNameOf(session, undefined)(user) : userId
    switch (action) {
        case DmLinkAction.add:
            void sendFriendRequest(session, userId).then(() =>
                showToast({
                    key: 'friend-request',
                    content: t('userProfile.friendRequestSent'),
                }),
            )
            return
        case DmLinkAction.accept:
            void sendFriendRequest(session, userId)
            return
        case DmLinkAction.remove:
            confirmRemoveFriend(session, userId, name)
            return
        case DmLinkAction.block:
            openRestrictionConfirmation('block', userId, name)
            return
        case DmLinkAction.unblock:
            void unblockWithToast(session, userId, name)
            return
        case DmLinkAction.mutuals:
            openMutualsSheet(userId, undefined, 'servers')
            return
    }
}
