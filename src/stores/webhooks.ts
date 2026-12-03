import { Endpoint } from '../core/api/paths'
import { DEFAULT_WEBHOOK_NAMES } from '../core/discord/webhooks'
import { useSession } from '../core/react'
import { useCachedRequest } from './requestCache'
import type { Session } from '../core/session'
import type { User } from './users'

/** A webhook object of GET /guilds/:id/webhooks. */
export interface Webhook {
    id: string
    /** A `WebhookType`. */
    type: number
    guild_id?: string | null
    channel_id: string | null
    name: string | null
    avatar: string | null
    /** Only an incoming webhook has one, and only for who may manage it. */
    token?: string
    /** Who made it. */
    user?: User
}

/** What PATCH /webhooks/:id takes (WebhooksActionCreators.update). */
export interface WebhookEdit {
    name?: string
    channel_id?: string
    /** A data URI, or null to remove it. */
    avatar?: string | null
}

/** Where a list of webhooks comes from: a channel, else the whole server. */
export interface WebhookScope {
    guildId: string
    channelId?: string
}

/** The cache key of a server's or a channel's webhooks. */
const webhooksKey = ({ guildId, channelId }: WebhookScope) =>
    `webhooks:${channelId ?? guildId}`

/** fetchForChannel, else fetchForGuild. Needs MANAGE_WEBHOOKS. */
const fetchWebhooks = (
    session: Session,
    { guildId, channelId }: WebhookScope,
) =>
    session.rest.get<Webhook[]>(
        channelId
            ? Endpoint.channelWebhooks(channelId)
            : Endpoint.guildWebhooks(guildId),
    )

/** Returns the webhooks of `scope`, held for the session and asked again on each mount and each `refresh`. */
export function useWebhooks(
    scope: WebhookScope,
    {
        enabled = true,
        refresh,
        onError,
    }: {
        enabled?: boolean
        refresh?: unknown
        onError: (error: unknown) => void
    },
): Webhook[] | undefined {
    const session = useSession()
    return useCachedRequest(
        webhooksKey(scope),
        () => fetchWebhooks(session, scope),
        { enabled, refresh, onError },
    )
}

/** WebhooksActionCreators.create: a new webhook in the channel, under one of the default names. */
export const createWebhook = (session: Session, channelId: string) =>
    session.rest.post<Webhook>(Endpoint.channelWebhooks(channelId), {
        body: {
            name: DEFAULT_WEBHOOK_NAMES[
                Math.floor(Math.random() * DEFAULT_WEBHOOK_NAMES.length)
            ],
        },
    })

/** WebhooksActionCreators.update. */
export const updateWebhook = (
    session: Session,
    webhookId: string,
    edit: WebhookEdit,
) => session.rest.patch<Webhook>(Endpoint.webhook(webhookId), { body: edit })

/** WebhooksActionCreators.delete. */
export const deleteWebhook = (
    session: Session,
    webhookId: string,
): Promise<void> => session.rest.delete(Endpoint.webhook(webhookId))

/** ChannelFollowerActionCreators.createChannelFollower: posts the announcement channel's updates into `targetId`. */
export const followChannel = (
    session: Session,
    channelId: string,
    targetId: string,
): Promise<void> =>
    session.rest.post(Endpoint.channelFollowers(channelId), {
        body: { webhook_channel_id: targetId },
    })
