import { useState } from 'react'
import { fieldErrors } from '../../core/api/auth'
import { logger } from '../../core/log'
import { useSession } from '../../core/react'
import {
    showAlert,
    showConfirmModal,
} from '../../design/components/modals/showAlert'
import { useDiscardGuard } from '../../design/components/modals/useDiscardGuard'
import { t } from '../../i18n'
import { deleteWebhook, updateWebhook } from '../../stores/webhooks'
import { AlertBody } from '../channelSettings/AlertBody'
import { showToast } from '../toasts'
import type { Session } from '../../core/session'
import type { Webhook, WebhookEdit } from '../../stores/webhooks'

const log = logger('Integrations')

/**
 * EditWebhook's handleSave: PATCHes the changed fields and goes back. A name error shows under the field. Leaving
 * with unsaved changes asks first (useBlockNavigation). `close` leaves without asking.
 */
export function useSaveWebhook(webhook: Webhook, edit: WebhookEdit) {
    const session = useSession()
    const [submitting, setSubmitting] = useState(false)
    const hasChanges = Object.keys(edit).length > 0
    const close = useDiscardGuard(hasChanges)
    const [nameError, setNameError] = useState<string>()
    const save = async () => {
        setSubmitting(true)
        try {
            await updateWebhook(session, webhook.id, edit)
            close()
        } catch (error) {
            log.warn('Could not save the webhook', error)
            const { name, ...other } = fieldErrors(error)
            setNameError(name)
            if (!name)
                showToast({
                    key: 'webhook-save-error',
                    variant: 'critical',
                    content:
                        Object.values(other)[0] ??
                        t('integrations.serverError'),
                })
        } finally {
            setSubmitting(false)
        }
    }
    return { save, submitting, nameError, hasChanges, close }
}

/** handleDeleteWebhook's alert, then handleConfirmDeleteWebhook: deletes and runs `onDeleted`, or says it failed. */
export function confirmDeleteWebhook(
    session: Session,
    webhook: Webhook,
    onDeleted: () => void,
) {
    const name = webhook.name ?? ''
    showConfirmModal({
        key: 'delete-webhook',
        title: t('integrations.deleteTitle', { name }),
        content: (
            <AlertBody textKey="integrations.deleteBody" values={{ name }} />
        ),
        confirmText: t('threadActions.yes'),
        cancelText: t('threadActions.no'),
        onConfirm: async () => {
            try {
                await deleteWebhook(session, webhook.id)
                onDeleted()
            } catch (error) {
                log.warn('Could not delete the webhook', error)
                showAlert({
                    key: 'delete-webhook-error',
                    title: t('integrations.deleteError'),
                    content: t('integrations.serverError'),
                })
            }
        },
    })
}
