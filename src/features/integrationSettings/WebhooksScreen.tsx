import { useIsFocused, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { HelpdeskArticle, helpArticleUrl } from '../../core/discord/helpdesk'
import { WebhookType } from '../../core/discord/webhooks'
import { logger } from '../../core/log'
import { openLink } from '../../core/openLink'
import { ActivityIndicator } from '../../design/components/ActivityIndicator'
import { SettingsScaffold } from '../../design/components/layout/SettingsScaffold'
import { Text } from '../../design/components/Text'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { useWebhooks } from '../../stores/webhooks'
import { systemSpans } from '../chat/system/format'
import { useWebhookAccess } from './useWebhookAccess'
import { NewWebhookRow, WebhookRow } from './WebhookRows'
import type { Webhook } from '../../stores/webhooks'
import type { WebhooksParams } from './routes'

const log = logger('Integrations')

/** getHelpText: what the page lists, with its Learn more link. */
function HelpText({ follower }: { follower: boolean }) {
    const url = helpArticleUrl(
        follower
            ? HelpdeskArticle.CHANNEL_FOLLOWING
            : HelpdeskArticle.WEBHOOKS_INTRODUCTION,
    )
    const spans = follower
        ? systemSpans({
              key: 'integrations.channelsFollowedHelp',
              values: { helpdeskArticle: { url } },
          })
        : systemSpans({
              key: 'integrations.webhooksHelp',
              values: { articleURL: { url } },
          })
    return (
        <Text variant="text-sm/medium" color="TEXT_MUTED">
            {spans.map(span =>
                span.link ? (
                    <Text
                        key={span.text}
                        variant="text-sm/medium"
                        color="TEXT_LINK"
                        onPress={() => void openLink(url)}
                    >
                        {span.text}
                    </Text>
                ) : (
                    span.text
                ),
            )}
        </Text>
    )
}

/** renderWebhooks' list: a spinner while loading, the empty state's title, or the rows. */
function WebhookList({
    webhooks,
    params,
}: {
    webhooks: Webhook[] | undefined
    params: WebhooksParams
}) {
    if (!webhooks) return <ActivityIndicator />
    if (webhooks.length === 0)
        return (
            <Text
                variant="heading-md/semibold"
                color="TEXT_STRONG"
                style={styles.empty}
            >
                {t(
                    params.type === WebhookType.CHANNEL_FOLLOWER
                        ? 'integrations.noChannelsFollowed'
                        : 'integrations.noWebhooks',
                )}
            </Text>
        )
    return (
        <TableRowGroup hasIcons>
            {webhooks.map(webhook => (
                <WebhookRow key={webhook.id} webhook={webhook} scope={params} />
            ))}
        </TableRowGroup>
    )
}

/**
 * IntegrationsSettingsWebhooksOverview: the webhooks of one type in a server or a channel. Ours: asked again on
 * focus, so an edit shows on the way back.
 */
export function WebhooksScreen() {
    const params = useRoute().params as WebhooksParams
    const allowed = useWebhookAccess(params)
    const focused = useIsFocused()
    const [failed, setFailed] = useState(false)
    const held = useWebhooks(params, {
        enabled: allowed && focused,
        refresh: focused,
        onError: error => {
            log.warn('Could not load the webhooks', error)
            setFailed(true)
        },
    })
    if (!allowed) return null
    const follower = params.type === WebhookType.CHANNEL_FOLLOWER
    const webhooks =
        held?.filter(webhook => webhook.type === params.type) ??
        (failed ? [] : undefined)
    return (
        <SettingsScaffold
            title={t(
                follower
                    ? 'integrations.channelsFollowed'
                    : 'integrations.webhooks',
            )}
        >
            <HelpText follower={follower} />
            {!follower && <NewWebhookRow scope={params} />}
            <WebhookList webhooks={webhooks} params={params} />
        </SettingsScaffold>
    )
}

const styles = StyleSheet.create(theme => ({
    empty: { paddingTop: theme.space.PX_32, textAlign: 'center' },
}))
