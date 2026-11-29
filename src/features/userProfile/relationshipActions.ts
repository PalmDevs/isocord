import { showConfirmModal } from '../../design/components/modals/showAlert'
import { showToast } from '../../design/components/overlays/toastStore'
import { t } from '../../i18n'
import { removeFriend, unblockUser } from '../../stores/relationships'
import type { Session } from '../../core/session'

const CONFIRM_KEY = 'user-profile-confirm'

/** UserProfileConfirmRemoveFriend: asks before unfriending, then removes the friend. */
export function confirmRemoveFriend(
    session: Session,
    userId: string,
    name: string,
): void {
    showConfirmModal({
        key: CONFIRM_KEY,
        title: t('userProfile.removeFriend'),
        content: t('userProfile.removeFriendBody', { name }),
        confirmText: t('userProfile.removeFriend'),
        onConfirm: () => removeFriend(session, userId),
    })
}

/** Unblocks a user, then shows showUnblockSuccessToast. */
export const unblockWithToast = (
    session: Session,
    userId: string,
    name: string,
): Promise<unknown> =>
    unblockUser(session, userId).then(() =>
        showToast({
            content: t('userProfile.unblocked', { username: name }),
            variant: 'success',
        }),
    )
