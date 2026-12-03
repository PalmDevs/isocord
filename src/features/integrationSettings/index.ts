import { EditWebhookScreen } from './EditWebhookScreen'
import { IntegrationsScreen } from './IntegrationsScreen'
import { INTEGRATION_ROUTES } from './routes'
import { WebhooksScreen } from './WebhooksScreen'
import type { Feature } from '../../core/feature'

export { openIntegrations } from './routes'

/** The integration_settings module: a server's or a channel's Integrations, its webhooks and followed channels. */
export const integrationSettingsFeature: Feature = {
    name: 'integrationSettings',
    screens: {
        [INTEGRATION_ROUTES.integrations]: IntegrationsScreen,
        [INTEGRATION_ROUTES.webhooks]: WebhooksScreen,
        [INTEGRATION_ROUTES.editWebhook]: EditWebhookScreen,
    },
}
