import { useNavigation, useRoute } from '@react-navigation/native'
import { FOLLOW_DESTINATION_CHANNEL_TYPES } from '../../core/discord/channelType'
import { WebhookType } from '../../core/discord/webhooks'
import { useSessionStore } from '../../core/react'
import { SettingsScaffold } from '../../design/components/layout/SettingsScaffold'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { openWebhooks } from './routes'
import { useWebhookAccess } from './useWebhookAccess'
import type { IntegrationsParams } from './routes'

/**
 * GuildSettingsModalIntegrations and ChannelSettingsIntegrationsOverview: Webhooks and Channels Followed. A channel
 * offers Channels Followed only where announcements can be followed into. Ours: no Twitch, YouTube or linked lobbies.
 */
export function IntegrationsScreen() {
    const navigation = useNavigation()
    const scope = useRoute().params as IntegrationsParams
    const allowed = useWebhookAccess(scope)
    const followed = useSessionStore(channelsStore, state => {
        if (!scope.channelId) return true
        const type = state.channels[scope.channelId]?.type
        return type !== undefined && FOLLOW_DESTINATION_CHANNEL_TYPES.has(type)
    })
    if (!allowed) return null
    return (
        <SettingsScaffold title={t('integrations.title')}>
            <TableRowGroup hasIcons>
                <TableRow
                    icon={<TableRowIcon name="WebhookIcon" />}
                    label={t('integrations.webhooks')}
                    subLabel={t('integrations.webhooksHint')}
                    arrow
                    onPress={() =>
                        openWebhooks(navigation, {
                            ...scope,
                            type: WebhookType.INCOMING,
                        })
                    }
                />
                {followed && (
                    <TableRow
                        icon={<TableRowIcon name="ChannelsFollowedIcon" />}
                        label={t('integrations.channelsFollowed')}
                        subLabel={t('integrations.channelsFollowedHint')}
                        arrow
                        onPress={() =>
                            openWebhooks(navigation, {
                                ...scope,
                                type: WebhookType.CHANNEL_FOLLOWER,
                            })
                        }
                    />
                )}
            </TableRowGroup>
        </SettingsScaffold>
    )
}
