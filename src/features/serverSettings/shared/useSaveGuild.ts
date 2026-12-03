import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { fieldErrors } from '../../../core/api/auth'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { t } from '../../../i18n'
import { updateGuild } from '../../../stores/guildActions'
import { showToast } from '../../toasts'
import type { GuildEdit } from '../../../stores/guildActions'

const log = logger('ServerSettings')

/**
 * handleOverviewSaveChanges: PATCHes `edit`, the fields that changed, then goes back with a toast. Errors of
 * fields come back by field name. GUILD_UPDATE brings the result to the store.
 */
export function useSaveGuild(guildId: string, edit: GuildEdit) {
    const session = useSession()
    const navigation = useNavigation()
    const [submitting, setSubmitting] = useState(false)
    const [errors, setErrors] = useState<Record<string, string>>({})
    const save = async () => {
        setSubmitting(true)
        try {
            await updateGuild(session, guildId, edit)
            navigation.goBack()
            showToast({ content: t('serverSettings.saved') })
        } catch (error) {
            log.warn('Could not save the server settings', error)
            const fields = fieldErrors(error)
            setErrors(fields)
            showToast({
                key: 'server-settings-error',
                variant: 'critical',
                content:
                    Object.values(fields)[0] ?? t('serverSettings.saveError'),
            })
        } finally {
            setSubmitting(false)
        }
    }
    return {
        save,
        submitting,
        errors,
        hasChanges: Object.keys(edit).length > 0,
    }
}
