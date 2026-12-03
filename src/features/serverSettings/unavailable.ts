import { t } from '../../i18n'
import { showToast } from '../toasts'

/** The toast of a Server Settings page the app doesn't have yet. */
export const showUnavailable = () =>
    showToast({
        key: 'server-settings-unavailable',
        content: t('serverSettings.unavailable'),
    })
