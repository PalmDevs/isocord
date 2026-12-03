import { useNavigation, usePreventRemove } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { t } from '../../../i18n'
import { showConfirmModal } from './showAlert'

/** maybeShowDiscardChangesAlert: asks before unsaved changes are dropped. */
function confirmDiscard(onConfirm: () => void) {
    showConfirmModal({
        key: 'discard-changes',
        title: t('common.discardTitle'),
        content: t('common.discardBody'),
        confirmText: t('common.discard'),
        cancelText: t('common.keepEditing'),
        onConfirm,
    })
}

/**
 * useBlockNavigation: while there are unsaved changes, the back gesture and button ask first. Returns `close`,
 * which leaves the screen without asking, such as after a save.
 */
export function useDiscardGuard(hasChanges: boolean): () => void {
    const navigation = useNavigation()
    const [closing, setClosing] = useState(false)
    usePreventRemove(hasChanges && !closing, ({ data }) =>
        confirmDiscard(() => navigation.dispatch(data.action)),
    )
    // Leaves once the guard above has been lifted.
    useEffect(() => {
        if (closing) navigation.goBack()
    }, [closing, navigation])
    return () => setClosing(true)
}
