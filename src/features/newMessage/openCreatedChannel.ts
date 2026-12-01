import { StackActions } from '@react-navigation/native'
import { logger } from '../../core/log'
import { t } from '../../i18n'
import { openChannel } from '../chat/links/openChannel'
import { showToast } from '../toasts'
import type { NavigationProp, ParamListBase } from '@react-navigation/native'

const log = logger('NewMessage')

/** Waits for a DM or group DM, closes the screens over the main tabs and opens its chat. */
export async function openCreatedChannel(
    navigation: Pick<NavigationProp<ParamListBase>, 'dispatch' | 'isFocused'>,
    channel: Promise<string>,
): Promise<void> {
    try {
        const channelId = await channel
        // Left meanwhile: the chat must not come up over another screen.
        if (!navigation.isFocused()) return
        navigation.dispatch(StackActions.popTo('main', { screen: 'messages' }))
        openChannel(channelId)
    } catch (error) {
        log.warn('Opening a DM failed', error)
        showToast({
            content: t('newMessage.failed'),
            variant: 'critical',
        })
    }
}
