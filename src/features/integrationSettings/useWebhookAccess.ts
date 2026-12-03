import { useNavigation } from '@react-navigation/native'
import { useEffect } from 'react'
import { WEBHOOK_CHANNEL_TYPES } from '../../core/discord/channelType'
import { Permission } from '../../core/discord/permissions'
import { useSessionStore } from '../../core/react'
import { channelsStore } from '../../stores/channels/channels'
import {
    useChannelPermissions,
    useGuildPermissions,
} from '../../stores/permissions'
import type { WebhookScope } from '../../stores/webhooks'

const managesWebhooks = (permissions: bigint) =>
    (permissions & Permission.MANAGE_WEBHOOKS) === Permission.MANAGE_WEBHOOKS

/**
 * Returns whether the user manages the webhooks of `scope`: PermissionStore's canManageWebhooks for a server,
 * ChannelSettingsOverview's for a channel, which also needs a webhook channel type. Leaves the screen once not.
 */
export function useWebhookAccess({
    guildId,
    channelId,
}: WebhookScope): boolean {
    const navigation = useNavigation()
    const guildPermissions = useGuildPermissions(guildId)
    const channelPermissions = useChannelPermissions(channelId ?? '')
    const channelType = useSessionStore(channelsStore, state =>
        channelId ? state.channels[channelId]?.type : undefined,
    )
    const allowed = channelId
        ? channelType !== undefined &&
          WEBHOOK_CHANNEL_TYPES.has(channelType) &&
          managesWebhooks(channelPermissions)
        : managesWebhooks(guildPermissions)
    useEffect(() => {
        if (!allowed) navigation.goBack()
    }, [allowed, navigation])
    return allowed
}
