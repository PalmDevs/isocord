import { useNavigation } from '@react-navigation/native'
import { ApiError, HTTP_TOO_MANY_REQUESTS } from '../../core/api/rest'
import { WEBHOOK_CHANNEL_TYPES } from '../../core/discord/channelType'
import { Permission } from '../../core/discord/permissions'
import { snowflakeTimestamp } from '../../core/discord/snowflake'
import { WebhookErrorCode } from '../../core/discord/webhooks'
import { logger } from '../../core/log'
import { useSession, useSessionStore } from '../../core/react'
import { Avatar } from '../../design/components/avatars/Avatar'
import { showAlert } from '../../design/components/modals/showAlert'
import { RowButton } from '../../design/components/table/RowButton'
import { TableRow } from '../../design/components/table/TableRow'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { can } from '../../stores/permissions'
import { createWebhook } from '../../stores/webhooks'
import { formatLongDate } from '../chat/timestamp'
import { openEditWebhook } from './routes'
import type { Session } from '../../core/session'
import type { Webhook, WebhookScope } from '../../stores/webhooks'

const log = logger('Integrations')

/** The avatar fills the row's 32 dp icon slot. */
const AVATAR_SIZE = 32

/** WebhookItem: the webhook's avatar and name, and when and by whom it was made. */
export function WebhookRow({
    webhook,
    scope,
}: {
    webhook: Webhook
    scope: WebhookScope
}) {
    const navigation = useNavigation()
    const timestamp = formatLongDate(new Date(snowflakeTimestamp(webhook.id)))
    return (
        <TableRow
            icon={
                <Avatar
                    user={{ id: webhook.id, avatar: webhook.avatar }}
                    size={AVATAR_SIZE}
                />
            }
            label={webhook.name ?? ''}
            subLabel={
                webhook.user
                    ? t('integrations.createdOnBy', {
                          timestamp,
                          user: webhook.user.username,
                      })
                    : t('integrations.createdOn', { timestamp })
            }
            arrow
            onPress={() => openEditWebhook(navigation, { ...scope, webhook })}
        />
    )
}

/** CreateWebhookButton's channel: the scope's own, else the server's first one the user manages webhooks in. */
function useTargetChannel(scope: WebhookScope): string | undefined {
    const session = useSession()
    return useSessionStore(channelsStore, state => {
        if (scope.channelId) return scope.channelId
        return (state.byGuild[scope.guildId] ?? [])
            .map(id => state.channels[id])
            .filter(
                channel => channel && WEBHOOK_CHANNEL_TYPES.has(channel.type),
            )
            .sort((a, b) => (a?.position ?? 0) - (b?.position ?? 0))
            .find(
                channel =>
                    channel &&
                    can(session, channel.id, Permission.MANAGE_WEBHOOKS),
            )?.id
    })
}

/** WebhooksActionCreators.create's alerts: too many webhooks, too fast, or anything else. */
function showCreateError(error: unknown) {
    const body =
        error instanceof ApiError &&
        error.code === WebhookErrorCode.TOO_MANY_WEBHOOKS
            ? 'integrations.tooManyWebhooks'
            : error instanceof ApiError &&
                error.status === HTTP_TOO_MANY_REQUESTS
              ? 'integrations.creatingTooFast'
              : 'integrations.serverError'
    showAlert({
        key: 'create-webhook-error',
        title: t('integrations.createError'),
        content: t(body),
    })
}

async function create(
    session: Session,
    channelId: string,
): Promise<Webhook | undefined> {
    try {
        return await createWebhook(session, channelId)
    } catch (error) {
        log.warn('Could not create the webhook', error)
        showCreateError(error)
    }
}

/** CreateWebhookButton: makes a webhook and opens it. Disabled without a channel to make it in. */
export function NewWebhookRow({ scope }: { scope: WebhookScope }) {
    const session = useSession()
    const navigation = useNavigation()
    const channelId = useTargetChannel(scope)
    return (
        <RowButton
            icon="WebhookPlusIcon"
            label={t('integrations.newWebhook')}
            disabled={!channelId}
            onPress={async () => {
                if (!channelId) return
                const webhook = await create(session, channelId)
                if (webhook) openEditWebhook(navigation, { ...scope, webhook })
            }}
        />
    )
}
