import { ChannelType } from '../../../../core/discord/channelType'
import { memberCanView, Permission } from '../../../../core/discord/permissions'
import { compareSnowflakes } from '../../../../core/discord/snowflake'
import { channelMentionNames } from '../../../../stores/channels/channelName'
import { isPrivate, isThread } from '../../../../stores/channels/channels'
import { can, canInGuild } from '../../../../stores/permissions'
import { newestMessageId, readStatesStore } from '../../../../stores/readStates'
import { displayName } from '../../../../stores/users'
import {
    channelVoiceStates,
    voiceStatesStore,
} from '../../../../stores/voiceStates'
import { emojiSuggestionsFor, getExpressionContext } from '../../../expressions'
import type { Session } from '../../../../core/session'
import type { Channel } from '../../../../stores/channels/channels'
import type { Guild } from '../../../../stores/guilds'
import type { Member } from '../../../../stores/members'
import type { Message } from '../../../../stores/readStates'
import type { User } from '../../../../stores/users'
import type { SearchEmoji, Sticker } from '../../../expressions'

/** MAX_AUTOCOMPLETE_RESULTS of the reference. */
export const MAX_RESULTS = 10
/** EmojiSuggestionBarSmall: three emojis (sortEmojisForDisplay(..., 3)). */
const BAR_MAX_EMOJIS = 3

export type Item =
    | { key: string; kind: 'emoji'; emoji: SearchEmoji }
    | { key: string; kind: 'user'; user: User; name: string }
    | { key: string; kind: 'role'; id: string; name: string; color?: number }
    | { key: string; kind: 'special'; name: 'everyone' | 'here' }
    | {
          key: string
          kind: 'channel'
          channel: Channel
          /** The name `#` writes it by: its own, or `name~1` after another of that name (channelMentionNames). */
          mention: string
          /** The name of the category the channel sits in, shown after it (Autocomplete's `category`). */
          category?: string
      }

export interface Suggestion {
    /** Text range replaced when an item is picked. */
    start: number
    end: number
    /** The bar for the plain-word emoji rule is a row of chips, the rest are a list. */
    bar: boolean
    items: Item[]
    /** The `:name` autocomplete (EMOJIS_AND_STICKERS): the name typed, shown in its section titles. */
    query?: string
    /** Its stickers, a row above the emojis. */
    stickers?: Sticker[]
}

/** What the suggestions are searched in: the session's state for the channel typed in. */
export interface SearchScope {
    session: Session
    channelId: string
    channel: Channel
    channels: Record<string, Channel>
    byGuild: Record<string, string[]>
    guild: Guild | undefined
    members: Record<string, Member> | undefined
    users: Record<string, User>
    /** The channel's loaded messages, newest first. */
    messages: Message[] | undefined
    /** A user's friend nickname where it shows in the channel. Matched and shown as a nickname, after the server's. */
    friendNickname: (userId: string) => string | undefined
}

/** The `@` being typed right before the cursor: what follows it. */
export const MENTION = /(?:^|\s)@([^\s@]{0,32})$/
/** The `#` being typed right before the cursor: what follows it. */
const CHANNEL_MENTION = /(?:^|\s)#([^\s#@<>"]{0,100})$/

/** Lower is better: exact, prefix, word start, anywhere; -1 when it does not match. */
function matchRank(name: string, query: string): number {
    const lowered = name.toLowerCase()
    if (lowered === query) return 0
    if (lowered.startsWith(query)) return 1
    if (new RegExp(`[\\s_.-]${escapeRegex(query)}`).test(lowered)) return 2
    return lowered.includes(query) ? 3 : -1
}
const escapeRegex = (text: string) =>
    text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The fuzzysearch package of the reference: whether `needle`'s characters all appear in `haystack`, in order. */
export function fuzzysearch(needle: string, haystack: string): boolean {
    if (needle.length > haystack.length) return false
    let from = 0
    for (const char of needle) {
        from = haystack.indexOf(char, from) + 1
        if (from === 0) return false
    }
    return true
}

/** StringUtils.stripDiacritics. */
const stripDiacritics = (text: string) =>
    text.normalize('NFD').replace(/\p{M}/gu, '')

/** queryMemberList's cap on the names that only match fuzzily. */
const MAX_FUZZY_USERS = 50

/**
 * AutocompleteUtils.queryMemberList: users whose name starts with `query`, then up to the limit fuzzy matches.
 * Each group puts the users in `recency` first, unlike the reference. Then by display name.
 */
export function queryMemberList(
    query: string,
    candidates: Array<{ user: User; nick: string | null | undefined }>,
    limit: number,
    recency?: ReadonlyMap<string, number>,
): Array<{ user: User; nick: string | null | undefined }> {
    type Entry = {
        user: User
        nick: string | null | undefined
        sort: string
        recent: number
    }
    const prefix: Entry[] = []
    const fuzzy: Entry[] = []
    for (const { user, nick } of candidates) {
        const names = [user.username, nick, user.global_name]
            .filter((name): name is string => !!name)
            .map(name => name.toLocaleLowerCase())
        const stripped = names.map(stripDiacritics)
        const entry = {
            user,
            nick,
            sort: stripDiacritics(
                (user.global_name ?? nick ?? user.username).toLocaleLowerCase(),
            ),
            recent: recency?.get(user.id) ?? Number.POSITIVE_INFINITY,
        }
        if ([...names, ...stripped].some(name => name.startsWith(query)))
            prefix.push(entry)
        else if (
            (fuzzy.length < MAX_FUZZY_USERS || entry.recent < Infinity) &&
            stripped.some(name => fuzzysearch(query, name))
        )
            fuzzy.push(entry)
    }
    // Two users never talked recently give NaN, which falls through to the name.
    const bySort = (a: Entry, b: Entry) =>
        a.recent - b.recent || (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0)
    prefix.sort(bySort)
    fuzzy.sort(bySort)
    return [...prefix, ...fuzzy].slice(0, limit)
}

/**
 * Returns the suggestion for the text before the cursor: mentions, channels or emojis, or null. With `serverWide`,
 * `@` mentions are of the whole server, not only of who may see the channel.
 */
export function findSuggestion(
    scope: SearchScope,
    text: string,
    cursor: number,
    wordEmojis: boolean,
    serverWide = false,
): Suggestion | null {
    const before = text.slice(0, cursor)
    const mention = MENTION.exec(before)
    if (mention) {
        const typed = mention[1] ?? ''
        const items = mentionItems(scope, typed.toLocaleLowerCase(), serverWide)
        const start = cursor - typed.length - 1
        return items.length > 0
            ? { start, end: cursor, bar: false, items }
            : null
    }
    const hash = CHANNEL_MENTION.exec(before)
    if (hash && scope.guild) {
        const typed = hash[1] ?? ''
        const items = channelItems(scope, scope.guild, typed.toLowerCase())
        const start = cursor - typed.length - 1
        return items.length > 0
            ? { start, end: cursor, bar: false, items }
            : null
    }
    return emojiSuggestion(
        scope.session,
        scope.channelId,
        text,
        cursor,
        wordEmojis,
    )
}

/** AutocompleteUtils.queryMentionResults: the users, then @everyone and @here, then the roles, ten in all. */
function mentionItems(
    scope: SearchScope,
    query: string,
    serverWide: boolean,
): Item[] {
    const { channel, channels, guild } = scope
    // A thread's members and permissions are its parent's (queryChannelUsers).
    const parent =
        isThread(channel) && channel.parent_id
            ? (channels[channel.parent_id] ?? channel)
            : channel
    const found = userItems(scope, parent, query, serverWide)
    if (!guild) return found
    const mentionAll = serverWide
        ? canInGuild(scope.session, guild, Permission.MENTION_EVERYONE)
        : can(scope.session, scope.channelId, Permission.MENTION_EVERYONE)
    const roles = roleItems(guild, query, mentionAll).slice(
        0,
        MAX_RESULTS - found.length,
    )
    const globals: Item[] = []
    if (mentionAll)
        for (const name of ['everyone', 'here'] as const)
            if (
                found.length + roles.length + globals.length < MAX_RESULTS &&
                fuzzysearch(query, name)
            )
                globals.push({ key: name, kind: 'special', name })
    return [...found, ...globals, ...roles]
}

const userItem = (user: User, nick: string | null | undefined): Item => ({
    key: `u${user.id}`,
    kind: 'user',
    user,
    // Inserts a name parse.ts will find again: nickname first, as it does.
    name: displayName(user, nick),
})

/** Returns each author's place among the channel's loaded messages: 0 for who talked last. */
export function recentAuthors(
    messages: Message[] | undefined,
): Map<string, number> {
    const order = new Map<string, number>()
    for (const message of messages ?? [])
        if (!order.has(message.author.id))
            order.set(message.author.id, order.size)
    return order
}

/**
 * queryChannelUsers: the users who may be mentioned in the channel (`parent` for a thread). With `anyMember`,
 * queryGuildUsers: any member of the server (canMentionAnyGuildUser). Recent authors first.
 */
export function userItems(
    scope: SearchScope,
    parent: Channel,
    query: string,
    anyMember = false,
): Item[] {
    const { session, guild, members, users, messages, friendNickname } = scope
    const recency = recentAuthors(messages)
    if (isPrivate(parent)) {
        // queryChannelUsers in a DM: its recipients and the current user.
        const candidates = [
            ...(parent.recipient_ids ?? []),
            session.userId,
        ].flatMap(id =>
            users[id] ? [{ user: users[id], nick: friendNickname(id) }] : [],
        )
        return queryMemberList(query, candidates, MAX_RESULTS, recency).map(
            ({ user, nick }) => userItem(user, nick),
        )
    }
    // With nothing typed: only the recent authors who are members, leaving room for roles and @everyone.
    if (query === '') {
        const recent = [...recency.keys()].flatMap(id => {
            const user =
                users[id] ?? messages?.find(m => m.author.id === id)?.author
            return user && members?.[id]
                ? [userItem(user, members[id].nick ?? friendNickname(id))]
                : []
        })
        if (recent.length > 0) return recent.slice(0, MAX_RESULTS)
    }
    // The members held for the server, unless `anyMember` only those who may see the channel (its VIEW_CHANNEL filter).
    const candidates: Array<{ user: User; nick: string | null | undefined }> =
        []
    for (const [id, member] of Object.entries(members ?? {})) {
        const user = users[id]
        if (
            user &&
            (!guild ||
                anyMember ||
                memberCanView(guild, parent, id, member.roles))
        )
            candidates.push({ user, nick: member.nick ?? friendNickname(id) })
    }
    return queryMemberList(query, candidates, MAX_RESULTS, recency).map(
        ({ user, nick }) => userItem(user, nick),
    )
}

/**
 * Roles that are mentionable, or all of them for those who may mention everyone, whose names hold the query's
 * characters in order. Always highest first, however closely each matches.
 */
export function roleItems(
    guild: Guild,
    query: string,
    mentionAll: boolean,
): Item[] {
    return Object.values(guild.roles)
        .filter(
            role =>
                role.id !== guild.id &&
                !!role.name &&
                (role.mentionable || mentionAll) &&
                fuzzysearch(query, role.name.toLowerCase()),
        )
        .sort((a, b) => (b.position ?? 0) - (a.position ?? 0))
        .map(role => ({
            key: `r${role.id}`,
            kind: 'role',
            id: role.id,
            name: role.name ?? '',
            color: role.color,
        }))
}

/**
 * Returns a channel comparator: occupied voice channels first, then the newest message. Reads the stores once,
 * not subscribed, so messages elsewhere never re-render a list.
 */
export function byActivity(
    session: Session,
): (a: Channel, b: Channel) => number {
    const { lastMessageIds } = session.get(readStatesStore).getState()
    const voice = session.get(voiceStatesStore).getState()
    const live = (channel: Channel) =>
        Number(channelVoiceStates(voice, channel.id).length > 0)
    return (a, b) =>
        live(b) - live(a) ||
        compareSnowflakes(
            newestMessageId(lastMessageIds, b),
            newestMessageId(lastMessageIds, a),
        )
}

/**
 * The server's visible channels whose names match, `pinnedId` first. Within a match rank: occupied voice channels,
 * then latest message, then server order. `types`: an application command's `channel_types`, categories included.
 */
export function channelItems(
    scope: SearchScope,
    guild: Guild,
    query: string,
    types?: number[],
    pinnedId?: string,
): Item[] {
    const { session, channels, byGuild } = scope
    const ranked: Array<{ rank: number; channel: Channel }> = []
    for (const id of byGuild[guild.id] ?? []) {
        const other = channels[id]
        if (
            !other?.name ||
            (types
                ? !types.includes(other.type)
                : other.type === ChannelType.GUILD_CATEGORY) ||
            !can(session, id, Permission.VIEW_CHANNEL)
        )
            continue
        const rank = query === '' ? 3 : matchRank(other.name, query)
        if (rank >= 0) ranked.push({ rank, channel: other })
    }
    const activity = byActivity(session)
    // Stable sort keeps the server's channel order for the rest.
    ranked.sort(
        (a, b) =>
            Number(b.channel.id === pinnedId) -
                Number(a.channel.id === pinnedId) ||
            a.rank - b.rank ||
            activity(a.channel, b.channel),
    )
    const names = channelMentionNames(channels, byGuild[guild.id] ?? [])
    return ranked.slice(0, MAX_RESULTS).map(({ channel }) => {
        const parent = channel.parent_id
            ? channels[channel.parent_id]
            : undefined
        return {
            key: channel.id,
            kind: 'channel',
            channel,
            mention: names.nameOf.get(channel.id) ?? channel.name ?? '',
            category:
                parent?.type === ChannelType.GUILD_CATEGORY
                    ? parent.name
                    : undefined,
        }
    })
}

/**
 * The emoji bar for a plain word (when `wordEmojis`), or the `:name` autocomplete with its stickers. Outside a
 * channel (null), the emojis usable anywhere.
 */
export function emojiSuggestion(
    session: Session,
    channelId: string | null,
    text: string,
    cursor: number,
    wordEmojis: boolean,
): Suggestion | null {
    const found = emojiSuggestionsFor(
        text.slice(0, cursor),
        getExpressionContext(session, channelId),
        { textAfterCursor: text.slice(cursor) },
    )
    if (!found || (found.kind === 'word' && !wordEmojis)) return null
    const items = found.unlocked
        .slice(0, found.kind === 'word' ? BAR_MAX_EMOJIS : undefined)
        .map<Item>(emoji => ({
            key: `e${emoji.type === 'custom' ? emoji.id : emoji.uniqueName}`,
            kind: 'emoji',
            emoji,
        }))
    if (found.kind === 'word')
        return items.length > 0
            ? { start: found.start, end: found.end, bar: true, items }
            : null
    const stickers = found.stickers.map(result => result.sticker)
    return items.length > 0 || stickers.length > 0
        ? {
              start: found.start,
              end: found.end,
              bar: false,
              items,
              query: found.query,
              stickers,
          }
        : null
}
