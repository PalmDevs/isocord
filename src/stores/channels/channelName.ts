import {
    ChannelType,
    GUILD_SELECTABLE_CHANNEL_TYPES,
} from '../../core/discord/channelType'
import { compareSnowflakes } from '../../core/discord/snowflake'
import { t } from '../../i18n'
import { displayName } from '../users'
import { isThread, isVoice } from './channels'
import type { User } from '../users'
import type { Channel } from './channels'

/** The name a DM shows when its other user is not known. */
const UNKNOWN_USER = '???'

/**
 * Port of computeChannelName (useChannelName). A DM is its user, a group DM its name or its people,
 * other channels their name. `prefixed` adds "@" to a DM and "#" to a text channel.
 * People go by their friend nickname, `friendNickOf` (RelationshipStore.getNickname).
 */
export function computeChannelName(
    channel: Channel,
    users: Record<string, User | undefined>,
    friendNickOf: (userId: string) => string | undefined,
    prefixed = false,
): string {
    const nameOf = (id: string) => displayName(users[id], friendNickOf(id))
    if (channel.type === ChannelType.DM) {
        const id = channel.recipient_ids?.[0] ?? ''
        if (!users[id]) return UNKNOWN_USER
        return prefixed ? `@${nameOf(id)}` : nameOf(id)
    }
    if (channel.type === ChannelType.GROUP_DM)
        return (
            channel.name ||
            (channel.recipient_ids ?? [])
                .map(nameOf)
                .filter(Boolean)
                .join(', ') ||
            t('messages.unnamedGroup')
        )
    const name = channel.name ?? ''
    return prefixed && !isThread(channel) && !isVoice(channel)
        ? `#${name}`
        : name
}

/** A server's channels as `#name` names them, and back. */
export interface ChannelMentionNames {
    /** The channel id of each name. */
    idOf: ReadonlyMap<string, string>
    /** The name of each channel id. */
    nameOf: ReadonlyMap<string, string>
}

/** One index per channels state and id list. Keyed by the state object, so it never outlives the account's state. */
const mentionNamesCache = new WeakMap<
    Record<string, Channel>,
    { ids: string[]; names: ChannelMentionNames }
>()

/** GuildChannelStore's order within a kind: by position, then by id. */
const byPosition = (a: Channel, b: Channel) =>
    (a.position ?? 0) - (b.position ?? 0) || compareSnowflakes(a.id, b.id)

/**
 * getTextChannelNameDisambiguations, widened to every channel a mention can name: text channels first, then voice
 * and stage channels, then threads, each by position. A name an earlier channel holds gets `~1`, `~2`. The
 * reference names only text channels apart, so there `#name` of a voice channel could mean a text channel.
 */
export function channelMentionNames(
    channels: Record<string, Channel>,
    ids: string[],
): ChannelMentionNames {
    const cached = mentionNamesCache.get(channels)
    if (cached?.ids === ids) return cached.names
    const listed = ids
        .map(id => channels[id])
        .filter(
            (channel): channel is Channel =>
                !!channel?.name && channel.type !== ChannelType.GUILD_CATEGORY,
        )
    const kind = (channel: Channel) =>
        GUILD_SELECTABLE_CHANNEL_TYPES.has(channel.type)
            ? 0
            : isVoice(channel)
              ? 1
              : isThread(channel)
                ? 2
                : 3
    listed.sort((a, b) => kind(a) - kind(b) || byPosition(a, b))
    const idOf = new Map<string, string>()
    const nameOf = new Map<string, string>()
    const counts = new Map<string, number>()
    for (const channel of listed) {
        const name = channel.name as string
        let count = counts.get(name) ?? 0
        let mention = count === 0 ? name : `${name}~${count}`
        // A channel really named `general~1` keeps its name from a later `general`.
        while (idOf.has(mention)) mention = `${name}~${++count}`
        counts.set(name, count + 1)
        idOf.set(mention, channel.id)
        nameOf.set(channel.id, mention)
    }
    const names = { idOf, nameOf }
    mentionNamesCache.set(channels, { ids, names })
    return names
}
