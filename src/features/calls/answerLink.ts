import { Linking } from 'react-native'
import { accountsStore, switchAccount } from '../../core/accounts'
import { logger } from '../../core/log'
import {
    accountParam,
    linkKind,
    linkScheme,
} from '../../native/IsocordConstants'
import notifications from '../../native/IsocordNotifications'
import { answerCall } from './actions'
import type { Session } from '../../core/session'

const log = logger('Calls')

/** `isocord://call/<channel>[?account=<userId>]`: what native opens when the user answers a ringing call (`Links.call`). */
const CALL_LINK = `${linkScheme}${linkKind.call}/`

let pendingCallAnswer: { userId: string; channelId: string } | null = null

/**
 * Joins the call of an answer link, from the one that started the app or one that reaches it running. Returns the
 * cleanup. The channel opener of MainTabs ignores these links.
 */
export function listenForAnswers(session: Session): () => void {
    const join = (channelId: string) => {
        answerCall(session, channelId).catch(error =>
            log.warn('Answer failed', error),
        )
    }
    const answer = (url: string | null | undefined) => {
        if (!url?.startsWith(CALL_LINK)) return
        const [channelId = '', query] = url
            .slice(CALL_LINK.length)
            .split('?', 2)
        if (!channelId) return
        notifications.clearLaunchLink()
        const prefix = `${accountParam}=`
        const accountId = query
            ?.split('&')
            .find(part => part.startsWith(prefix))
            ?.slice(prefix.length)
        if (
            accountId &&
            accountId !== session.userId &&
            accountsStore.getState().accounts.some(a => a.id === accountId)
        ) {
            pendingCallAnswer = { userId: accountId, channelId }
            switchAccount(accountId)
            return
        }
        join(channelId)
    }
    if (pendingCallAnswer?.userId === session.userId) {
        const { channelId } = pendingCallAnswer
        pendingCallAnswer = null
        join(channelId)
    } else {
        void Linking.getInitialURL().then(answer)
    }
    const subscription = Linking.addEventListener('url', event =>
        answer(event.url),
    )
    return () => subscription.remove()
}
