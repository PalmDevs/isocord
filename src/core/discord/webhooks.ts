import { Endpoint } from '../api/paths'
import { API_BASE, API_VERSION } from '../constants'

/** WebhookTypes. */
export const WebhookType = {
    INCOMING: 1,
    CHANNEL_FOLLOWER: 2,
} as const

/** AbortCodes the webhook actions name. */
export const WebhookErrorCode = {
    TOO_MANY_WEBHOOKS: 30007,
} as const

/**
 * The names WebhooksActionCreators.create picks from at random. The decompiled list is lost, so these are the web
 * client's.
 */
export const DEFAULT_WEBHOOK_NAMES = ['Captain Hook', 'Spidey Bot'] as const

/** WEBHOOK_INTEGRATION under getAPIBaseURL(false), the API base without its version: the URL an app posts to. */
export const webhookUrl = (webhookId: string, token: string) =>
    `${API_BASE.slice(0, -`/v${API_VERSION}`.length)}${Endpoint.webhook(webhookId)}/${token}`
