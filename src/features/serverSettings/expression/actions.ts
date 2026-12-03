import { fieldErrors } from '../../../core/api/auth'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { t } from '../../../i18n'
import { showToast } from '../../toasts'

const log = logger('ServerSettings')

/** Uploading needs one of these, changing the ones of others needs MANAGE (useManageResourcePermissions). */
export const EXPRESSION_ACCESS =
    Permission.CREATE_GUILD_EXPRESSIONS | Permission.MANAGE_GUILD_EXPRESSIONS

/** Awaits an upload, edit or delete, with a toast for the outcome. Returns whether it worked. */
export async function runExpressionAction(
    action: Promise<unknown>,
): Promise<boolean> {
    try {
        await action
        showToast({ content: t('serverSettings.expression.updated') })
        return true
    } catch (error) {
        log.warn('Could not change the expressions', error)
        showToast({
            key: 'server-settings-expression-error',
            variant: 'critical',
            content:
                Object.values(fieldErrors(error))[0] ??
                t('serverSettings.expression.error'),
        })
        return false
    }
}
