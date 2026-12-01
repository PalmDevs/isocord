import { ApiError } from '../../core/api/rest'
import { RelationshipErrorCode } from '../../core/discord/relationships'
import { logger } from '../../core/log'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { t } from '../../i18n'
import { acceptFriendRequest, removeFriend } from '../../stores/relationships'
import { displayName, usersStore } from '../../stores/users'
import { showToast } from '../toasts'
import type { Session } from '../../core/session'

const log = logger('Friends')

/** FriendsUtils.humanizeAbortCode: why a friend request could not be sent or accepted. */
export function friendRequestError(error: unknown, tag: string): string {
    switch (error instanceof ApiError ? error.code : undefined) {
        case RelationshipErrorCode.INCOMING_DISABLED:
            return t('friends.error.notAccepting', { tag })
        case RelationshipErrorCode.TOO_MANY_FRIENDS:
            return t('friends.error.tooManyFriends')
        case RelationshipErrorCode.ALREADY_FRIENDS:
            return t('friends.error.alreadyFriends')
        case RelationshipErrorCode.TOO_MANY_BLOCKED_USERS:
            return t('friends.error.tooManyBlocked')
        case RelationshipErrorCode.TOO_MANY_PENDING_OUTGOING:
            return t('friends.error.tooManyOutgoing')
        case RelationshipErrorCode.USER_QUARANTINED:
        case RelationshipErrorCode.LIMITED_ACCESS:
            return t('friends.error.limitedAccess')
        default:
            return t('friends.error.invalid')
    }
}

const showFailure = (content: string) =>
    showToast({ key: 'friend-request-failed', content, variant: 'critical' })

/** presentFriendRequestAcceptedToast. */
const showAccepted = (session: Session, userId: string) => {
    const user = session.get(usersStore).getState().users[userId]
    showToast({
        key: 'TOAST_FRIEND_REQUEST_ACCEPTED',
        content: t('friends.added', { username: displayName(user) }),
        icon: 'UserPlusIcon',
        iconColor: 'STATUS_POSITIVE',
    })
}

/** PeopleUtils.maybeConfirmFriendRequestAccept: accepts a request, and asks first when it is from a stranger. */
export async function acceptRequest(
    session: Session,
    userId: string,
): Promise<void> {
    try {
        await acceptFriendRequest(session, userId)
        showAccepted(session, userId)
    } catch (error) {
        if (
            error instanceof ApiError &&
            error.code === RelationshipErrorCode.INVALID_NO_CONFIRMATION
        ) {
            confirmStranger(session, userId)
            return
        }
        log.warn('Accepting a friend request failed', error)
        showFailure(friendRequestErrorFor(session, userId, error))
    }
}

/** AcceptRequestConfirmationModal. */
function confirmStranger(session: Session, userId: string): void {
    showConfirmModal({
        key: 'accept-friend-request-confirm',
        title: t('friends.strangerTitle'),
        content: t('friends.strangerBody'),
        confirmText: t('userProfile.accept'),
        variant: 'primary',
        onConfirm: () =>
            acceptFriendRequest(session, userId, true).then(
                () => showAccepted(session, userId),
                error => {
                    log.warn('Accepting a stranger failed', error)
                    showFailure(friendRequestErrorFor(session, userId, error))
                },
            ),
    })
}

const friendRequestErrorFor = (
    session: Session,
    userId: string,
    error: unknown,
): string => {
    const user = session.get(usersStore).getState().users[userId]
    return error instanceof ApiError
        ? friendRequestError(error, user?.username ?? '')
        : t('error.generic')
}

/** PeopleUtils.cancelFriendRequest: ignores an incoming request or cancels one that was sent. */
export async function dismissRequest(
    session: Session,
    userId: string,
): Promise<void> {
    try {
        await removeFriend(session, userId)
    } catch (error) {
        log.warn('Dismissing a friend request failed', error)
        showFailure(t('error.generic'))
    }
}
