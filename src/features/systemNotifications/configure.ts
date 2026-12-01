import { accountsStore } from '../../core/accounts'
import { accountIdentity, encodeProperties } from '../../core/api/identity'
import { RestClient } from '../../core/api/rest'
import { solveCaptcha } from '../../core/captcha'
import { GATEWAY_CAPABILITIES } from '../../core/constants'
import { accountStorage } from '../../core/storage'
import { t } from '../../i18n'
import native from '../../native/IsocordNotifications'
import type { Account } from '../../core/accounts'
import type { ClientIdentity } from '../../core/api/identity'
import type { Session } from '../../core/session'

function sendConfig(
    userId: string,
    username: string,
    token: string,
    identity: ClientIdentity,
    accountHeaders: (superProperties: string) => Record<string, string>,
): void {
    // The background session is never the app in use (SessionHeartbeatScheduler, RequestGatewaySocket).
    const properties = {
        ...identity.superProperties(),
        client_app_state: 'background',
    }
    native.configure(
        JSON.stringify({
            userId,
            username,
            token,
            capabilities: GATEWAY_CAPABILITIES,
            properties: JSON.stringify({
                ...properties,
                is_fast_connect: false,
                gateway_connect_reasons: 'NO_REASONS',
            }),
            headers: accountHeaders(encodeProperties(properties)),
            strings: {
                groupRealtime: t('systemNotifications.groupRealtime'),
                groupSocial: t('systemNotifications.groupSocial'),
                groupServer: t('systemNotifications.groupServer'),
                channelDirectMessages: t('systemNotifications.directMessages'),
                channelMessages: t('systemNotifications.messages'),
                channelConnection: t('systemNotifications.connection'),
                channelInApp: t('settings.inAppNotifications.section'),
                groupOther: t('systemNotifications.groupOther'),
                channelCalls: t('systemNotifications.calls'),
                channelFriendRequests: t('systemNotifications.friendRequests'),
                channelReactions: t('systemNotifications.reactions'),
                channelFriendActivity: t('systemNotifications.friendActivity'),
                channelForum: t('systemNotifications.forum'),
                channelEvents: t('systemNotifications.events'),
                channelSystem: t('systemNotifications.systemMessages'),
                incomingCall: t('systemNotifications.incomingCall'),
                decline: t('systemNotifications.decline'),
                accept: t('systemNotifications.accept'),
                answerCall: t('systemNotifications.answerCall'),
                declineCall: t('systemNotifications.declineCall'),
                ignore: t('systemNotifications.ignore'),
                // Templates: the service fills in {username} and {emoji}.
                friendRequest: t('systemNotifications.friendRequest'),
                friendAccepted: t('systemNotifications.friendAccepted'),
                reacted: t('systemNotifications.reacted'),
                statusUpdated: t('systemNotifications.statusUpdated'),
                happeningNow: t('systemNotifications.happeningNow'),
                connected: t('systemNotifications.connected'),
                connecting: t('systemNotifications.connecting'),
                reply: t('systemNotifications.reply'),
                markAsRead: t('systemNotifications.markAsRead'),
                spoiler: t('systemNotifications.spoiler'),
                you: t('messages.previewYou'),
                unnamedGroup: t('messages.unnamedGroup'),
                previewImage: t('messages.previewImage'),
                previewVideo: t('messages.previewVideo'),
                previewAudio: t('messages.previewAudio'),
                previewFile: t('messages.previewFile'),
                previewSticker: t('messages.previewSticker'),
                previewEmbed: t('messages.previewEmbed'),
                previewForwarded: t('messages.previewForwarded'),
            },
        }),
    )
}

/** The active account as GatewayService needs it (AccountConfig in NotificationPrefs.kt). */
export function configure(session: Session): void {
    const username =
        accountsStore
            .getState()
            .accounts.find(account => account.id === session.userId)
            ?.username ?? ''
    sendConfig(
        session.userId,
        username,
        session.token,
        session.rest.identity,
        superProperties => session.rest.accountHeaders(superProperties),
    )
}

/** Registers a stored (possibly inactive) account with GatewayService. */
export function configureAccount(account: Account): void {
    const identity = accountIdentity(account.id, accountStorage(account.id))
    const rest = new RestClient({
        identity,
        token: account.token,
        solveCaptcha,
    })
    sendConfig(
        account.id,
        account.username,
        account.token,
        identity,
        superProperties => rest.accountHeaders(superProperties),
    )
}
