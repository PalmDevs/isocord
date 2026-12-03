import type { NavigationProp, ParamListBase } from '@react-navigation/native'
import type { Webhook, WebhookScope } from '../../stores/webhooks'

/** The root stack routes of the screens here (GuildSettingsSections and ChannelSettingsSections share them). */
export const INTEGRATION_ROUTES = {
    integrations: 'integrations',
    webhooks: 'webhooks',
    editWebhook: 'editWebhook',
} as const

/** INTEGRATIONS: a server's, or a channel's when `channelId` is set. */
export type IntegrationsParams = WebhookScope

/** WEBHOOKS and CHANNELS_FOLLOWED: the webhooks of one type. */
export interface WebhooksParams extends WebhookScope {
    /** A `WebhookType`. */
    type: number
}

/** EDIT_WEBHOOK: the webhook as the list had it, as the reference passes it. */
export interface EditWebhookParams extends WebhookScope {
    webhook: Webhook
}

type Navigation = Pick<NavigationProp<ParamListBase>, 'navigate'>

/** The Integrations rows of GuildSettingsModalLanding and renderUncommonSettingsSection. */
export const openIntegrations = (
    navigation: Navigation,
    params: IntegrationsParams,
) => navigation.navigate(INTEGRATION_ROUTES.integrations, params)

/** The Webhooks and Channels Followed rows. */
export const openWebhooks = (navigation: Navigation, params: WebhooksParams) =>
    navigation.navigate(INTEGRATION_ROUTES.webhooks, params)

/** WebhookItem's press, and CreateWebhookButton once the webhook is made. */
export const openEditWebhook = (
    navigation: Navigation,
    params: EditWebhookParams,
) => navigation.navigate(INTEGRATION_ROUTES.editWebhook, params)
