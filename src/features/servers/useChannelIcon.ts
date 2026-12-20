import { ChannelType } from '../../core/discord/channelType'
import { useSession, useSessionStore } from '../../core/react'
import { channelsStore } from '../../stores/channels/channels'
import { guildsStore } from '../../stores/guilds'
import { channelIcon, fullChannelIcon } from './channelIcon'
import type { IconName } from '../../design/icons/Icon'
import type { Channel } from '../../stores/channels/channels'
import type { ChannelIconOptions, ChannelIconSource } from './channelIcon'

/** Returns what `fullChannelIcon` reads for a channel, updated with its guild and parent. */
function useIconSource(channel: Channel | undefined): ChannelIconSource {
    const guild = useSessionStore(guildsStore, state =>
        channel?.guild_id ? state.guilds[channel.guild_id] : undefined,
    )
    const parent = useSessionStore(channelsStore, state =>
        channel?.parent_id ? state.channels[channel.parent_id] : undefined,
    )
    return { guild, parent }
}

/**
 * Returns the channel's icon with its traits. `withGuildRules` marks the server's rules channel
 * (getChannelIconComponentWithGuild).
 */
export function useChannelIcon(
    channel: Channel | undefined,
    options: ChannelIconOptions & { withGuildRules?: boolean } = {},
): IconName {
    const source = useIconSource(channel)
    if (!channel) return channelIcon(ChannelType.GUILD_TEXT)
    const rules =
        options.rules ??
        (options.withGuildRules === true &&
            source.guild?.rulesChannelId === channel.id)
    return fullChannelIcon(channel, source, { ...options, rules })
}

/** Returns a function giving channels of the guild their icon, for lists (getChannelIconComponentWithGuild). */
export function useGuildChannelIcons(
    guildId: string | undefined,
    { withGuildRules = false }: { withGuildRules?: boolean } = {},
): (channel: Channel) => IconName {
    const session = useSession()
    const guild = useSessionStore(guildsStore, state =>
        guildId ? state.guilds[guildId] : undefined,
    )
    return channel => {
        // Only a forum post reads its parent, whose type never changes: read once, not subscribed to.
        const { channels } = session.get(channelsStore).getState()
        const parent = channel.parent_id
            ? channels[channel.parent_id]
            : undefined
        return fullChannelIcon(
            channel,
            { guild, parent },
            { rules: withGuildRules && guild?.rulesChannelId === channel.id },
        )
    }
}
