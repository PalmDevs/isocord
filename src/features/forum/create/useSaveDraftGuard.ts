import { useNavigation, usePreventRemove } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { t } from '../../../i18n'

/**
 * ForumComposerModal's handleClose: leaving a post with changes asks whether to keep it as a draft
 * (showForumComposerCloseAlert). Discard runs `discard`. The draft is saved as it is typed, so Save as Draft only
 * leaves. Returns `close`, which leaves without asking, such as after posting.
 */
export function useSaveDraftGuard(
    hasChanges: boolean,
    discard: () => void,
): () => void {
    const navigation = useNavigation()
    const [closing, setClosing] = useState(false)
    usePreventRemove(hasChanges && !closing, ({ data }) =>
        showConfirmModal({
            key: 'forum-post-draft',
            title: t('forum.create.saveTitle'),
            content: t('forum.create.saveBody'),
            confirmText: t('forum.create.saveDraft'),
            cancelText: t('common.discard'),
            variant: 'primary',
            onConfirm: () => navigation.dispatch(data.action),
            onCancel: () => {
                discard()
                navigation.dispatch(data.action)
            },
        }),
    )
    // Leaves once the guard above has been lifted.
    useEffect(() => {
        if (closing) navigation.goBack()
    }, [closing, navigation])
    return () => setClosing(true)
}
