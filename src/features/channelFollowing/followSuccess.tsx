import { showAlert } from '../../design/components/modals/showAlert'
import { t } from '../../i18n'
import type { MessageKey } from '../../i18n'

/** ChannelFollowSuccessAlert's headings, one picked at random. */
const SUCCESS_TITLES: readonly MessageKey[] = [
    'followChannel.success.spiffy',
    'followChannel.success.good',
    'followChannel.success.dapper',
    'followChannel.success.swanky',
    'followChannel.success.snazzy',
    'followChannel.success.dandy',
    'followChannel.success.cozy',
    'followChannel.success.nifty',
    'followChannel.success.neato',
    'followChannel.success.lively',
]

/** ChannelFollowSuccessAlert, without its illustration. */
export function showFollowSuccess() {
    const title =
        SUCCESS_TITLES[Math.floor(Math.random() * SUCCESS_TITLES.length)]
    showAlert({
        key: 'follow-channel-success',
        title: t(title ?? 'followChannel.success.good'),
        content: t('followChannel.successBody'),
        confirmText: t('followChannel.gotIt'),
    })
}
