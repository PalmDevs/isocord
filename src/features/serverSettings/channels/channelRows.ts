import { ChannelType } from '../../../core/discord/channelType'
import { isThread, isVoice } from '../../../stores/channels/channels'
import { byPosition, sortChannels } from '../../servers/channelListRows'
import type { Channel } from '../../../stores/channels/channels'
import type { ChannelSettingsRow } from './channelsOrder'

const isCategory = (channel: Channel) =>
    channel.type === ChannelType.GUILD_CATEGORY

/**
 * The server's channels as the channel list orders them: those without a category first, then each category
 * with its channels, text before voice. Empty categories are kept. Threads are left out.
 */
export function channelRows(channels: Channel[]): ChannelSettingsRow[] {
    const own = channels.filter(channel => !isThread(channel))
    const categories = own.filter(isCategory).sort(byPosition)
    const ids = new Set(categories.map(category => category.id))
    const children = new Map<string | null, Channel[]>()
    for (const channel of own) {
        if (isCategory(channel)) continue
        const key =
            channel.parent_id && ids.has(channel.parent_id)
                ? channel.parent_id
                : null
        children.set(key, [...(children.get(key) ?? []), channel])
    }
    const rowsOf = (parentId: string | null): ChannelSettingsRow[] =>
        sortChannels(children.get(parentId) ?? []).map(channel => ({
            type: 'channel',
            id: channel.id,
            parentId,
            voice: isVoice(channel),
        }))
    return [
        ...rowsOf(null),
        ...categories.flatMap(category => [
            {
                type: 'category' as const,
                id: category.id,
                parentId: null,
                voice: false,
            },
            ...rowsOf(category.id),
        ]),
    ]
}
