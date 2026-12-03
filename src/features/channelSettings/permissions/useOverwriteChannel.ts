import { useNavigation } from '@react-navigation/native'
import { useEffect } from 'react'
import { Permission } from '../../../core/discord/permissions'
import { useSessionStore } from '../../../core/react'
import { channelsStore } from '../../../stores/channels/channels'
import { useChannelPermissions } from '../../../stores/permissions'
import type { Channel } from '../../../stores/channels/channels'

export type GuildChannel = Channel & { guild_id: string }

/**
 * Returns the guild channel while the user may change its permissions (renderPermissions' MANAGE_ROLES). The
 * screen goes back when the channel is gone or the permission is lost.
 */
export function useOverwriteChannel(
    channelId: string,
): GuildChannel | undefined {
    const navigation = useNavigation()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const permissions = useChannelPermissions(channelId)
    const allowed =
        channel?.guild_id !== undefined &&
        (permissions & Permission.MANAGE_ROLES) !== 0n
    useEffect(() => {
        if (!allowed) navigation.goBack()
    }, [allowed, navigation])
    return allowed ? (channel as GuildChannel) : undefined
}
