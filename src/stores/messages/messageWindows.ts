import {
    isAttachmentUrlExpired,
    isEmbedMediaUrlExpired,
} from '../../core/api/attachmentUrls'
import { Endpoint } from '../../core/api/paths'
import { ApiError } from '../../core/api/rest'
import { compareSnowflakes } from '../../core/discord/snowflake'
import { defineStore } from '../../core/session'
import { usersStore } from '../users'
import { messagesStore, PAGE_SIZE } from './messages'
import type { Session } from '../../core/session'
import type { Message } from '../readStates'
import type { ChannelMessages, EmbedMedia } from './messageTypes'

/**
 * Returns which sides of an `around` page may have more, for the target at `index` (newest first). The counts of
 * MessageActionCreators.fetchMessages for a jump: a side is short when it came back below half the limit.
 */
export function aroundEdges(
    messages: Message[],
    index: number,
): Pick<ChannelMessages, 'hasMore' | 'hasMoreAfter'> {
    const half = Math.floor(PAGE_SIZE / 2)
    const older = messages.length - index - 1
    return {
        hasMore: older >= half + (PAGE_SIZE % 2) - 1,
        hasMoreAfter: index + 1 >= half,
    }
}

/**
 * Returns the index, in newest-first `messages`, of the message with `messageId`, or of the one nearest to its time
 * when it is not there (a deleted message): the newest one not after it, else the oldest. -1 when empty.
 */
export function nearestMessageIndex(
    messages: Message[],
    messageId: string,
): number {
    const index = messages.findIndex(
        message => compareSnowflakes(message.id, messageId) <= 0,
    )
    return index === -1 ? messages.length - 1 : index
}

/** Wait after a failed history request before the scroll position asks again. */
const FAILURE_BACKOFF_MS = 5000

/** A session's history bookkeeping. */
interface WindowState {
    /** Bumped on every READY. A history request that started in an older epoch is discarded. */
    epoch: number
    /** Bumped when a channel's loaded messages are replaced wholesale. A request that started before is discarded. */
    generations: Map<string, number>
    /** When a history request last failed, by channel (`after:` prefixed for newer pages). */
    failures: Map<string, number>
}

const windowStates = new WeakMap<Session, WindowState>()

function windowState(session: Session): WindowState {
    let state = windowStates.get(session)
    if (!state) {
        state = { epoch: 0, generations: new Map(), failures: new Map() }
        windowStates.set(session, state)
    }
    return state
}

/** Starts a new epoch: requests made before it are discarded. */
export function nextEpoch(session: Session): void {
    windowState(session).epoch++
}

const windowGeneration = (session: Session, channelId: string) =>
    windowState(session).generations.get(channelId) ?? 0

const replaceWindow = (session: Session, channelId: string) => {
    const next = windowGeneration(session, channelId) + 1
    windowState(session).generations.set(channelId, next)
    return next
}

const recentlyFailed = (session: Session, key: string) =>
    Date.now() - (windowState(session).failures.get(key) ?? 0) <
    FAILURE_BACKOFF_MS

/**
 * Mirrors ChannelMessages.loadComplete for the newest page: the page replaces what is loaded.
 * Older messages are dropped because nothing says they join up with the page.
 * Kept, as the reference merges them back: gateway messages newer than the page,
 * and messages still sending or failed.
 * A newer message that was loaded before the request is dropped: the server no longer has it.
 */
function mergeNewest(
    known: Message[],
    page: Message[],
    loadedBefore: Set<string>,
): Pick<ChannelMessages, 'messages' | 'hasMore'> {
    const newest = page[0]
    const kept = known.filter(
        message =>
            message.state !== undefined ||
            (newest !== undefined &&
                !loadedBefore.has(message.id) &&
                compareSnowflakes(message.id, newest.id) > 0),
    )
    return {
        messages: [...kept, ...page].sort((a, b) =>
            compareSnowflakes(b.id, a.id),
        ),
        hasMore: page.length === PAGE_SIZE,
    }
}

/** History carries full user objects the gateway may never have sent. */
export function upsertUsers(session: Session, page: Message[]): void {
    session
        .get(usersStore)
        .getState()
        .upsert(
            page.flatMap(message => [
                message.author,
                ...(message.mentions ?? []),
                message.referenced_message?.author,
            ]),
        )
}

function patchChannel(
    session: Session,
    channelId: string,
    patch: Partial<ChannelMessages>,
): void {
    session.get(messagesStore).setState(state => ({
        channels: {
            ...state.channels,
            [channelId]: {
                messages: [],
                hasMore: true,
                error: false,
                ...state.channels[channelId],
                loading: false,
                ...patch,
            },
        },
    }))
}

const embedMediaExpired = (media: EmbedMedia | undefined) =>
    media !== undefined && isEmbedMediaUrlExpired(media.url)

/** AttachmentUrlUtils.messageHasExpiredAttachmentUrl. Messages still sending have no signed URLs yet. */
function hasExpiredAttachmentUrl(message: Message): boolean {
    if (message.state !== undefined) return false
    return (
        (message.attachments ?? []).some(attachment =>
            isAttachmentUrlExpired(attachment.url),
        ) ||
        (message.embeds ?? []).some(
            embed =>
                embedMediaExpired(embed.image) ||
                embedMediaExpired(embed.video),
        )
    )
}

/**
 * MessageManager.fetchMessages: opening a chat whose history holds an expired attachment URL loads it again.
 * Signed URLs expire, and the media proxy refuses an expired one, so its image would never load.
 */
export function refreshExpiredHistory(
    session: Session,
    channelId: string,
): void {
    const channel = session.get(messagesStore).getState().channels[channelId]
    if (!channel || channel.stale) return
    if (channel.messages.some(hasExpiredAttachmentUrl))
        patchChannel(session, channelId, { stale: true })
}

/** Loads the newest page of a channel, or the page before what is already loaded. */
export async function loadMessages(
    session: Session,
    channelId: string,
    older = false,
): Promise<void> {
    const store = session.get(messagesStore)
    const current = store.getState().channels[channelId]
    if (current?.loading || (older && !current?.hasMore)) return
    // After a failed history request, wait before the scroll position asks again.
    if (older && recentlyFailed(session, channelId)) return
    if (!older && current && !current.error && !current.stale) return
    if (!older) {
        store.setState(state => ({
            recent: [channelId, ...state.recent.filter(id => id !== channelId)],
        }))
    }

    const before = older ? current?.messages.at(-1)?.id : undefined
    // Messages that arrive after this are the gateway's, and may be newer than the page.
    const loadedBefore = new Set(current?.messages.map(message => message.id))
    const set = (patch: Partial<ChannelMessages>) =>
        store.setState(state => ({
            channels: {
                ...state.channels,
                [channelId]: {
                    messages: [],
                    hasMore: true,
                    error: false,
                    ...state.channels[channelId],
                    loading: false,
                    ...patch,
                },
            },
        }))
    const epoch = windowState(session).epoch
    const generation = windowGeneration(session, channelId)
    set({ loading: true, error: false })
    try {
        const page = await session.rest.get<Message[]>(
            Endpoint.channelMessages(channelId),
            {
                // MessageActionCreators `fetchMessages`.
                retries: 2,
                query: { limit: PAGE_SIZE, before },
            },
        )
        // A jump replaced what is loaded while this was in flight, or a READY discarded it (and asked again).
        if (
            windowGeneration(session, channelId) !== generation ||
            windowState(session).epoch !== epoch
        )
            return
        upsertUsers(session, page)
        const known = store.getState().channels[channelId]?.messages ?? []
        if (!older) {
            // A detached window (`jumpToPresent`) is replaced the same way; it never holds newer messages.
            const merged = mergeNewest(known, page, loadedBefore)
            // MessagesRenderer fetchMoreBefore: the next page waits for the list to near its top.
            set({
                ...merged,
                hasMoreAfter: false,
                present: undefined,
                stale: false,
            })
            return
        }
        // A new message trimmed the oldest meanwhile: the page no longer joins up. The list asks again.
        if (known.at(-1)?.id !== before) {
            set({})
            return
        }
        // Messages that arrived over the gateway while the request was in flight are already in `known`.
        const ids = new Set(known.map(message => message.id))
        const merged = [
            ...known,
            ...page.filter(message => !ids.has(message.id)),
        ].sort((a, b) => compareSnowflakes(b.id, a.id))
        set({ messages: merged, hasMore: page.length === PAGE_SIZE })
    } catch {
        if (
            windowGeneration(session, channelId) !== generation ||
            windowState(session).epoch !== epoch
        )
            return
        if (older) windowState(session).failures.set(channelId, Date.now())
        set({ error: true })
    }
}

/** Returns what to keep of the present when a detached window replaces `channel`. None when it may have gaps. */
function presentOf(
    channel: ChannelMessages | undefined,
): ChannelMessages['present'] {
    if (!channel || channel.stale || channel.error) return undefined
    if (channel.hasMoreAfter) return channel.present
    const { messages, hasMore } = channel
    if (messages.length === 0) return undefined
    return {
        messages: messages.slice(0, PAGE_SIZE),
        hasMore: hasMore || messages.length > PAGE_SIZE,
    }
}

/**
 * Makes sure a message is loaded so the list can scroll to it: when it is not, the window around it replaces what
 * the channel has loaded (the reference's jump: `around`, then `hasMoreBefore`/`hasMoreAfter` from how many messages
 * came back on each side). A message that is gone still loads the messages around its time (`nearestMessageIndex`).
 * `missing` when nothing around it can be read.
 */
export async function jumpToMessage(
    session: Session,
    channelId: string,
    messageId: string,
): Promise<'loaded' | 'missing' | 'failed' | 'cancelled'> {
    const store = session.get(messagesStore)
    const current = store.getState().channels[channelId]
    if (current?.messages.some(message => message.id === messageId))
        return 'loaded'
    const generation = replaceWindow(session, channelId)
    patchChannel(session, channelId, { loading: true, error: false })
    // The jump did not happen: what was shown stays, and an empty channel still has to load its newest page.
    const giveUp = () => {
        patchChannel(session, channelId, {
            ...(current?.messages.length ? {} : { stale: true }),
        })
        void loadMessages(session, channelId)
    }
    try {
        const page = await session.rest.get<Message[]>(
            Endpoint.channelMessages(channelId),
            { query: { limit: PAGE_SIZE, around: messageId }, retries: 2 },
        )
        if (windowGeneration(session, channelId) !== generation)
            return 'cancelled'
        const messages = [...page].sort((a, b) => compareSnowflakes(b.id, a.id))
        // The API answers with the messages near a deleted one as well.
        const index = nearestMessageIndex(messages, messageId)
        if (index === -1) {
            giveUp()
            return 'missing'
        }
        upsertUsers(session, messages)
        const edges = aroundEdges(messages, index)
        const before = store.getState().channels[channelId]
        patchChannel(session, channelId, {
            messages,
            ...edges,
            present:
                edges.hasMoreAfter && !current?.error
                    ? presentOf(before)
                    : undefined,
            stale: false,
        })
        return 'loaded'
    } catch (error) {
        if (windowGeneration(session, channelId) !== generation)
            return 'cancelled'
        giveUp()
        return error instanceof ApiError &&
            error.status >= 400 &&
            error.status < 500 &&
            error.status !== 429
            ? 'missing'
            : 'failed'
    }
}

/** Loads the page after a detached window's newest message. */
export async function loadNewerMessages(
    session: Session,
    channelId: string,
): Promise<void> {
    const store = session.get(messagesStore)
    const current = store.getState().channels[channelId]
    const after = current?.messages[0]?.id
    if (!current?.hasMoreAfter || current.loading || !after) return
    if (recentlyFailed(session, `after:${channelId}`)) return
    const generation = windowGeneration(session, channelId)
    patchChannel(session, channelId, { loading: true })
    try {
        const page = await session.rest.get<Message[]>(
            Endpoint.channelMessages(channelId),
            { query: { limit: PAGE_SIZE, after }, retries: 2 },
        )
        if (windowGeneration(session, channelId) !== generation) return
        upsertUsers(session, page)
        const known = store.getState().channels[channelId]?.messages ?? []
        const ids = new Set(known.map(message => message.id))
        patchChannel(session, channelId, {
            messages: [
                ...page.filter(message => !ids.has(message.id)),
                ...known,
            ].sort((a, b) => compareSnowflakes(b.id, a.id)),
            hasMoreAfter: page.length === PAGE_SIZE,
            ...(page.length === PAGE_SIZE ? {} : { present: undefined }),
        })
    } catch {
        if (windowGeneration(session, channelId) !== generation) return
        windowState(session).failures.set(`after:${channelId}`, Date.now())
        patchChannel(session, channelId, {})
    }
}

/**
 * ChannelMessages.jumpToPresent: leaves a detached window for the present kept beside it. Without one that can be
 * trusted, the newest page is loaded and replaces it (see `loadMessages`).
 */
export async function jumpToPresent(
    session: Session,
    channelId: string,
): Promise<void> {
    const current = session.get(messagesStore).getState().channels[channelId]
    if (!current?.hasMoreAfter) return
    // Requests for the window are discarded; the window stays on screen until the newest page arrives.
    replaceWindow(session, channelId)
    const { present } = current
    if (
        present &&
        !current.stale &&
        !present.messages.some(hasExpiredAttachmentUrl)
    ) {
        const ids = new Set(present.messages.map(message => message.id))
        // A message sent from the window goes with the user.
        const sending = current.messages.filter(
            message => message.state !== undefined && !ids.has(message.id),
        )
        patchChannel(session, channelId, {
            messages: [...sending, ...present.messages],
            hasMore: present.hasMore,
            hasMoreAfter: false,
            present: undefined,
        })
        return
    }
    patchChannel(session, channelId, { stale: true })
    await loadMessages(session, channelId)
}

/**
 * Refreshes history when the connection opens again. A store of its own, next to `messagesStore` in the stores
 * list, so `messages.ts` doesn't import the loaders that import it.
 */
export const messageHistoryStore = defineStore('messageHistory', session => {
    const store = session.get(messagesStore)
    const { dispatch } = session.gateway
    /** Pending history and failed refreshes to retry after reconnecting. */
    const wanted = () =>
        Object.entries(store.getState().channels).flatMap(([id, channel]) =>
            channel.loading || (channel.stale && channel.error) ? [id] : [],
        )
    // MessageStore.handleConnectionOpen: anything loaded before this connection may have gaps. It stays on
    // screen, and an open chat refetches its newest page (see loadMessages). Requests from before READY are
    // discarded (one may never answer on a connection that died in the background), so they are made again.
    const markStale = () => {
        nextEpoch(session)
        store.setState(state => ({
            channels: Object.fromEntries(
                Object.entries(state.channels).map(([id, channel]) => [
                    id,
                    {
                        ...channel,
                        stale: true,
                        loading: false,
                        error: false,
                    },
                ]),
            ),
        }))
    }
    const retryWanted = () => {
        for (const id of wanted()) void loadMessages(session, id)
    }

    dispatch.on('ISOCORD_READY_START', markStale)
    dispatch.on('ISOCORD_READY_COMPLETE', retryWanted)
    dispatch.on('READY', () => {
        const retry = wanted()
        markStale()
        for (const id of retry) void loadMessages(session, id)
    })
    // A resumed session missed nothing, but a refresh that failed while the connection was down is made again.
    dispatch.on('RESUMED', () => {
        for (const id of wanted())
            if (store.getState().channels[id]?.error)
                void loadMessages(session, id)
    })
})
