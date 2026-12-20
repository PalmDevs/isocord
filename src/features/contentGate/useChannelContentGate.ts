import { useSession, useSessionStore } from '../../core/react'
import { channelsStore } from '../../stores/channels/channels'
import { contentGateOf, contentGatesStore } from '../../stores/contentGates'
import { guildsStore } from '../../stores/guilds'
import { usersStore } from '../../stores/users'
import type { ContentGate } from '../../stores/contentGates'

/** useChannelContentGate: the gate a guild channel shows instead of its content, if any. */
export function useChannelContentGate(
    channelId: string,
): ContentGate | undefined {
    const session = useSession()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const parent = useSessionStore(channelsStore, state =>
        channel?.parent_id ? state.channels[channel.parent_id] : undefined,
    )
    const guild = useSessionStore(guildsStore, state =>
        channel?.guild_id ? state.guilds[channel.guild_id] : undefined,
    )
    const nsfwAllowed = useSessionStore(
        usersStore,
        state => state.users[session.userId]?.nsfw_allowed,
    )
    const agreed = useSessionStore(contentGatesStore, state => state)
    return contentGateOf({ channel, parent, guild, nsfwAllowed, agreed })
}
