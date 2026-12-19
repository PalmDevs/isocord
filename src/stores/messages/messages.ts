import { createStore } from 'zustand/vanilla'
import { MessageFlag } from '../../core/discord/messages'
import { compareSnowflakes } from '../../core/discord/snowflake'
import { defineStore } from '../../core/session'
import { SECOND } from '../../core/time'
import { channelsStore } from '../channels/channels'
import {
    sameEmoji,
    withPollVote,
    withReactionAdded,
    withReactionBatchAdded,
    withReactionRemoved,
} from './reactionEdits'
import { withReferencesChanged, withReferencesDeleted } from './referenceEdits'
import type { StoreApi } from 'zustand/vanilla'
import type { Session } from '../../core/session'
import type { Message } from '../readStates'
import type { User } from '../users'
import type {
    Attachment,
    ChannelMessages,
    Embed,
    MessagesState,
    Reaction,
} from './messageTypes'
import type { DebouncedReaction, ReactionChange } from './reactionEdits'

export type ReactionEvent = {
    channel_id: string
    message_id: string
    user_id: string
    emoji: Reaction['emoji']
    /** A super reaction. */
    burst?: boolean
    /** Only on MESSAGE_REACTION_ADD of a super reaction. */
    burst_colors?: string[]
    /** Local only: where a reaction taken back by a failed removal goes back in the list. */
    restore_index?: number
    /** Only on MESSAGE_REACTION_ADD. */
    member?: { nick?: string | null; user?: User }
    message_author_id?: string
}

/** Returns what a reaction event changes, `mine` when `userId` made it. */
export const reactionChangeOf = (
    event: ReactionEvent,
    userId: string,
): ReactionChange => ({
    emoji: event.emoji,
    burst: event.burst === true,
    burstColors: event.burst_colors,
    index: event.restore_index,
    mine: event.user_id === userId,
})

/** MESSAGE_POLL_VOTE_ADD and _REMOVE. */
type PollVoteEvent = {
    channel_id: string
    message_id: string
    user_id: string
    answer_id: number
}

declare module '../../core/gateway/events' {
    interface GatewayEvents {
        MESSAGE_UPDATE: Partial<Message> & { id: string; channel_id: string }
        MESSAGE_DELETE: { id: string; channel_id: string }
        MESSAGE_DELETE_BULK: { ids: string[]; channel_id: string }
        MESSAGE_REACTION_ADD: ReactionEvent
        MESSAGE_REACTION_ADD_MANY: {
            channel_id: string
            message_id: string
            reactions: DebouncedReaction[]
        }
        MESSAGE_REACTION_REMOVE: ReactionEvent
        MESSAGE_REACTION_REMOVE_ALL: { channel_id: string; message_id: string }
        MESSAGE_REACTION_REMOVE_EMOJI: {
            channel_id: string
            message_id: string
            emoji: Reaction['emoji']
        }
        MESSAGE_POLL_VOTE_ADD: PollVoteEvent
        MESSAGE_POLL_VOTE_REMOVE: PollVoteEvent
    }
}

/** A message of a channel, from its chat window or from the preview. */
export function findMessage(
    state: MessagesState,
    channelId: string,
    messageId: string,
): Message | undefined {
    return (
        state.channels[channelId]?.messages.find(
            message => message.id === messageId,
        ) ??
        (state.preview?.channelId === channelId
            ? state.preview.messages.find(message => message.id === messageId)
            : undefined)
    )
}

/** The loaded messages a message is shown among (newest first): its chat window, or the preview. */
export function messagesAround(
    state: MessagesState,
    channelId: string,
    messageId: string,
): Message[] {
    const chat = state.channels[channelId]?.messages ?? []
    if (chat.some(message => message.id === messageId)) return chat
    return state.preview?.channelId === channelId
        ? state.preview.messages
        : chat
}

/** Messages one history request asks for: getMessageLimit, MAX_MESSAGES_PER_CHANNEL on mobile. */
export const PAGE_SIZE = 25

/** MAX_LOADED_MESSAGES: a chat at the bottom keeps this many when new messages arrive. */
export const MAX_LOADED_MESSAGES = 100

const CACHED_CHANNELS = 10

/** Channels whose list last reported resting above the newest message (DimensionStore). */
const awayFromBottom = new WeakMap<Session, Set<string>>()

/** DimensionActionCreators.updateChannelDimensions: where a chat's list rests, for trimming. */
export function setAtBottom(
    session: Session,
    channelId: string,
    atBottom: boolean,
): void {
    let away = awayFromBottom.get(session)
    if (!away) {
        away = new Set()
        awayFromBottom.set(session, away)
    }
    if (atBottom) away.delete(channelId)
    else away.add(channelId)
}

/** Changes a channel's loaded messages, and its present while a detached window is shown. */
function changeMessages(
    channel: ChannelMessages,
    change: (messages: Message[]) => Message[],
): ChannelMessages {
    const messages = change(channel.messages)
    const { present } = channel
    const newest = present && change(present.messages)
    if (messages === channel.messages && newest === present?.messages)
        return channel
    return {
        ...channel,
        messages,
        ...(present && newest
            ? { present: { ...present, messages: newest } }
            : {}),
    }
}

/**
 * ChannelMessages.receiveMessage: adds a new message with `change`. In a chat at the bottom, the oldest past
 * MAX_LOADED_MESSAGES are dropped (truncateTop) and scrolling up loads them again. Away from the bottom nothing is
 * dropped: truncateBottom is a no-op on mobile. A chat whose list never reported counts as at the bottom.
 */
function receive(
    store: StoreApi<MessagesState>,
    session: Session,
    channelId: string,
    change: (messages: Message[]) => Message[],
): void {
    store.setState(state => {
        const channel = state.channels[channelId]
        if (!channel) return state
        const messages = change(channel.messages)
        if (messages === channel.messages) return state
        const trim =
            messages.length > MAX_LOADED_MESSAGES &&
            !awayFromBottom.get(session)?.has(channelId)
        return {
            channels: {
                ...state.channels,
                [channelId]: trim
                    ? {
                          ...channel,
                          messages: messages.slice(0, MAX_LOADED_MESSAGES),
                          hasMore: true,
                      }
                    : { ...channel, messages },
            },
        }
    })
}

/** Channels whose newest page is saved to the cache. */
function cachedChannels(state: MessagesState): Array<[string, Message[]]> {
    return state.recent.slice(0, CACHED_CHANNELS).flatMap(id => {
        // A detached window is not the newest page.
        if (state.channels[id]?.hasMoreAfter) return []
        const messages = state.channels[id]?.messages
        // Messages still being sent are not worth restoring: they can no longer be sent after a restart.
        const sent = messages
            ?.filter(message => !message.state)
            .map(withoutLocalEmbeds)
        return sent?.length
            ? [[id, sent.slice(0, PAGE_SIZE)] as [string, Message[]]]
            : []
    })
}

/** How long the sender's local GIF preview waits for the server's own embed before it is dropped. */
const LOCAL_EMBED_WAIT = 10 * SECOND

/** The embed lists the sender made for a GIF, kept on a confirmed message until the server's unfurl replaces them. */
const localEmbeds = new WeakSet<Embed[]>()

function withoutLocalEmbeds(message: Message): Message {
    return message.embeds && localEmbeds.has(message.embeds)
        ? { ...message, embeds: [] }
        : message
}

/** Drops a confirmed message's local embeds if the server's unfurl has not replaced them by then (no Embed Links, a failed unfurl). */
function expireLocalEmbeds(
    session: Session,
    channelId: string,
    messageId: string,
): void {
    const embeds = session
        .get(messagesStore)
        .getState()
        .channels[channelId]?.messages.find(
            message => message.id === messageId,
        )?.embeds
    if (!embeds || !localEmbeds.has(embeds)) return
    setTimeout(
        () =>
            editChannel(session, channelId, messages =>
                messages.some(message => message.embeds === embeds)
                    ? messages.map(withoutLocalEmbeds)
                    : messages,
            ),
        LOCAL_EMBED_WAIT,
    )
}

/** Adds the users a message shows: its author, its mentions and the author of the message it replies to. */
export function addMessageUsers(message: Message, users: Set<string>): void {
    users.add(message.author.id)
    for (const user of message.mentions ?? []) users.add(user.id)
    if (message.referenced_message)
        users.add(message.referenced_message.author.id)
}
/** Puts a server message into a channel's list, replacing the pending message it confirms (same nonce). */
function confirmPending(messages: Message[], message: Message): Message[] {
    const pending =
        message.nonce === undefined
            ? -1
            : messages.findIndex(
                  existing =>
                      existing.state !== undefined &&
                      String(existing.nonce) === String(message.nonce),
              )
    if (pending !== -1) {
        const existing = messages[pending]
        // Discord unfurls link embeds asynchronously after MESSAGE_CREATE: our own preview stays until its MESSAGE_UPDATE.
        const kept =
            existing?.embeds?.length &&
            !message.embeds?.length &&
            message.content === existing.content
                ? existing.embeds
                : undefined
        if (kept) localEmbeds.add(kept)
        const resolved = kept ? { ...message, embeds: kept } : message
        // The echo may have arrived first, in which case the real message is already there.
        const rest = messages.filter(
            (existing, index) =>
                index !== pending && existing.id !== message.id,
        )
        const held = Math.min(pending, rest.length)
        // A message whose files took a while is newer than the messages that came in meanwhile: it goes above them.
        const passed = rest.findIndex(
            (other, index) =>
                index < held &&
                other.state === undefined &&
                compareSnowflakes(other.id, message.id) < 0,
        )
        const at = passed === -1 ? held : passed
        return [...rest.slice(0, at), resolved, ...rest.slice(at)]
    }
    const existingIndex = messages.findIndex(
        existing => existing.id === message.id,
    )
    if (existingIndex === -1) return [message, ...messages]
    if (!message.embeds?.length) return messages
    const next = [...messages]
    next[existingIndex] = { ...messages[existingIndex], ...message }
    return next
}

export const messagesStore = defineStore(
    'messages',
    session => {
        const store = createStore<MessagesState>(() => ({
            channels: {},
            recent: [],
        }))
        const { dispatch } = session.gateway

        /** Changes a channel's loaded messages, and the preview's when it shows the channel. */
        const edit = (
            channelId: string,
            change: (messages: Message[]) => Message[],
        ) =>
            store.setState(state => {
                let next: Partial<MessagesState> | undefined
                const channel = state.channels[channelId]
                const edited = channel && changeMessages(channel, change)
                if (edited && edited !== channel)
                    next = {
                        channels: { ...state.channels, [channelId]: edited },
                    }
                const shown = state.preview
                if (shown?.channelId === channelId) {
                    const changed = change(shown.messages)
                    if (changed !== shown.messages)
                        next = {
                            ...next,
                            preview: { ...shown, messages: changed },
                        }
                }
                return next ?? state
            })
        const editOne = (
            channelId: string,
            id: string,
            change: (message: Message) => Message,
        ) =>
            edit(channelId, messages => {
                const index = messages.findIndex(message => message.id === id)
                const current = messages[index]
                if (!current) return messages
                const changed = change(current)
                if (changed === current) return messages
                const next = [...messages]
                next[index] = changed
                return next
            })

        // A detached window does not reach the present: the message joins the present it is kept beside.
        const receivePresent = (message: Message) =>
            store.setState(state => {
                const channel = state.channels[message.channel_id]
                if (!channel?.present) return state
                const messages = confirmPending(
                    channel.present.messages,
                    message,
                )
                const trim = messages.length > MAX_LOADED_MESSAGES
                return {
                    channels: {
                        ...state.channels,
                        [message.channel_id]: {
                            ...channel,
                            present: {
                                messages: trim
                                    ? messages.slice(0, MAX_LOADED_MESSAGES)
                                    : messages,
                                hasMore: trim || channel.present.hasMore,
                            },
                        },
                    },
                }
            })
        dispatch.on('MESSAGE_CREATE', message => {
            if (store.getState().channels[message.channel_id]?.hasMoreAfter)
                return receivePresent(message)
            receive(store, session, message.channel_id, messages =>
                confirmPending(messages, message),
            )
            expireLocalEmbeds(session, message.channel_id, message.id)
        })
        dispatch.on('MESSAGE_UPDATE', update => {
            editOne(update.channel_id, update.id, message => ({
                ...message,
                ...update,
            }))
            // ReferencedMessageStore MESSAGE_UPDATE: replies show the edited message.
            edit(update.channel_id, messages =>
                withReferencesChanged(
                    messages,
                    new Set([update.id]),
                    referenced => referenced && { ...referenced, ...update },
                ),
            )
        })
        // MessageStore MESSAGE_DELETE: a deleted revealed message hands the reveal to the next newer one.
        const nextRevealAfterDelete = (
            messages: Message[],
            revealed: string | undefined,
            ids: Set<string>,
        ): string | undefined => {
            if (!revealed || !ids.has(revealed)) return revealed
            const index = messages.findIndex(message => message.id === revealed)
            // Newest first: the newer messages come before it.
            return messages
                .slice(0, Math.max(index, 0))
                .reverse()
                .find(message => !ids.has(message.id))?.id
        }
        const nextRevealsAfterDelete = (
            messages: Message[],
            revealed: string[] | undefined,
            ids: Set<string>,
        ): string[] | undefined =>
            revealed?.some(id => ids.has(id))
                ? revealed.flatMap(
                      id => nextRevealAfterDelete(messages, id, ids) ?? [],
                  )
                : revealed
        const passReveal = (channelId: string, ids: Set<string>) =>
            store.setState(state => {
                const channel = state.channels[channelId]
                const nextChannelReveal = nextRevealsAfterDelete(
                    channel?.messages ?? [],
                    channel?.revealedIds,
                    ids,
                )
                const shown =
                    state.preview?.channelId === channelId
                        ? state.preview
                        : undefined
                const nextPreviewReveal = nextRevealsAfterDelete(
                    shown?.messages ?? [],
                    shown?.revealedIds,
                    ids,
                )
                const channelChanged =
                    channel && nextChannelReveal !== channel.revealedIds
                const previewChanged =
                    shown && nextPreviewReveal !== shown.revealedIds
                if (!channelChanged && !previewChanged) return state
                return {
                    ...(channelChanged
                        ? {
                              channels: {
                                  ...state.channels,
                                  [channelId]: {
                                      ...channel,
                                      revealedIds: nextChannelReveal,
                                  },
                              },
                          }
                        : {}),
                    ...(previewChanged
                        ? {
                              preview: {
                                  ...shown,
                                  revealedIds: nextPreviewReveal,
                              },
                          }
                        : {}),
                }
            })
        dispatch.on('MESSAGE_DELETE', ({ id, channel_id }) => {
            passReveal(channel_id, new Set([id]))
            edit(channel_id, messages => {
                const next = messages.filter(message => message.id !== id)
                return withReferencesDeleted(
                    next.length === messages.length ? messages : next,
                    new Set([id]),
                )
            })
        })
        dispatch.on('MESSAGE_DELETE_BULK', ({ ids, channel_id }) => {
            const deleted = new Set(ids)
            passReveal(channel_id, deleted)
            edit(channel_id, messages => {
                const next = messages.filter(
                    message => !deleted.has(message.id),
                )
                return withReferencesDeleted(
                    next.length === messages.length ? messages : next,
                    deleted,
                )
            })
        })
        const reactionChange = (event: ReactionEvent) =>
            reactionChangeOf(event, session.userId)
        dispatch.on('MESSAGE_REACTION_ADD', event =>
            editOne(event.channel_id, event.message_id, message =>
                withReactionAdded(message, reactionChange(event)),
            ),
        )
        dispatch.on('MESSAGE_REACTION_ADD_MANY', event =>
            editOne(event.channel_id, event.message_id, message =>
                withReactionBatchAdded(
                    message,
                    event.reactions,
                    session.userId,
                ),
            ),
        )
        dispatch.on('MESSAGE_REACTION_REMOVE_ALL', event =>
            editOne(event.channel_id, event.message_id, message => ({
                ...message,
                reactions: [],
            })),
        )
        dispatch.on('MESSAGE_REACTION_REMOVE_EMOJI', event =>
            editOne(event.channel_id, event.message_id, message => ({
                ...message,
                reactions: (message.reactions ?? []).filter(
                    reaction => !sameEmoji(reaction.emoji, event.emoji),
                ),
            })),
        )
        dispatch.on('MESSAGE_REACTION_REMOVE', event =>
            editOne(event.channel_id, event.message_id, message =>
                withReactionRemoved(message, reactionChange(event)),
            ),
        )
        const pollVote = (event: PollVoteEvent, added: boolean) =>
            editOne(event.channel_id, event.message_id, message =>
                withPollVote(
                    message,
                    Number(event.answer_id),
                    event.user_id === session.userId,
                    added,
                ),
            )
        dispatch.on('MESSAGE_POLL_VOTE_ADD', event => pollVote(event, true))
        dispatch.on('MESSAGE_POLL_VOTE_REMOVE', event => pollVote(event, false))

        return store
    },
    {
        // The first frame shows a chat only when one is open. `get` restores it then.
        deferRestore: true,
        cache: state => ({
            channels: Object.fromEntries(
                cachedChannels(state).map(([id, messages]) => [
                    id,
                    {
                        messages,
                        hasMore: true,
                        loading: false,
                        error: false,
                        stale: true,
                    },
                ]),
            ),
            recent: state.recent.slice(0, CACHED_CHANNELS),
        }),
        // Members only for the authors, for their server names, avatars and role colours.
        references: (saved, references, session) => {
            const { channels } = session.get(channelsStore).getState()
            for (const [id, { messages }] of Object.entries(
                saved.channels ?? {},
            )) {
                const guildId = channels[id]?.guild_id
                let members: Set<string> | undefined
                if (guildId) {
                    members = references.members.get(guildId) ?? new Set()
                    references.members.set(guildId, members)
                }
                for (const message of messages) {
                    addMessageUsers(message, references.users)
                    members?.add(message.author.id)
                }
            }
        },
        mergeCache: (live, cached) => ({
            ...cached,
            channels: { ...cached.channels, ...live.channels },
            recent: live.recent.length ? live.recent : cached.recent,
        }),
    },
)

function editChannel(
    session: Session,
    channelId: string,
    change: (messages: Message[]) => Message[],
): void {
    session.get(messagesStore).setState(state => {
        const channel = state.channels[channelId]
        if (!channel) return state
        const edited = changeMessages(channel, change)
        if (edited === channel) return state
        return { channels: { ...state.channels, [channelId]: edited } }
    })
}

/**
 * MessageActionCreators.revealMessage: opens a blocked or ignored messages group, or closes it when open. Several
 * groups can be open at once. `groupIds` are the ids that opened the group, or its oldest message when closed.
 */
export function toggleRevealed(
    session: Session,
    channelId: string,
    groupIds: string[],
): void {
    setRevealed(session, channelId, ids => toggleReveal(ids, groupIds))
}

/** MessageStore MESSAGE_REVEAL: opens the blocked or ignored messages group that holds a message, for a jump. */
export function revealMessage(
    session: Session,
    channelId: string,
    messageId: string,
): void {
    setRevealed(session, channelId, ids => addReveal(ids, messageId))
}

/** Closes a group opened by any of `groupIds`, or opens it by the first. */
function toggleReveal(
    revealed: string[] | undefined,
    groupIds: string[],
): string[] | undefined {
    const kept = revealed?.filter(id => !groupIds.includes(id))
    if (kept && kept.length < (revealed?.length ?? 0)) return kept
    const [opener] = groupIds
    return opener ? addReveal(revealed, opener) : revealed
}

function addReveal(
    revealed: string[] | undefined,
    messageId: string,
): string[] {
    return revealed?.includes(messageId)
        ? revealed
        : [...(revealed ?? []), messageId]
}

function setRevealed(
    session: Session,
    channelId: string,
    next: (revealedIds: string[] | undefined) => string[] | undefined,
): void {
    session.get(messagesStore).setState(state => {
        const channel = state.channels[channelId]
        if (!channel) return state
        const revealedIds = next(channel.revealedIds)
        if (revealedIds === channel.revealedIds) return state
        return {
            channels: {
                ...state.channels,
                [channelId]: { ...channel, revealedIds },
            },
        }
    })
}

/** MessageActionCreators.revealMessage: opens a blocked or ignored messages group in the preview, or closes it. */
export function togglePreviewRevealed(
    session: Session,
    groupIds: string[],
): void {
    setPreviewRevealed(session, ids => toggleReveal(ids, groupIds))
}

/** MessageStore MESSAGE_REVEAL: opens the blocked or ignored messages group that holds a message in the preview. */
export function revealPreviewMessage(
    session: Session,
    messageId: string,
): void {
    setPreviewRevealed(session, ids => addReveal(ids, messageId))
}

function setPreviewRevealed(
    session: Session,
    next: (revealedIds: string[] | undefined) => string[] | undefined,
): void {
    session.get(messagesStore).setState(state => {
        const preview = state.preview
        if (!preview) return state
        const revealedIds = next(preview.revealedIds)
        if (revealedIds === preview.revealedIds) return state
        return { preview: { ...preview, revealedIds } }
    })
}

/** Shows a message the user is sending at the bottom of the chat. Its id is its nonce until the server answers. */
export function addPendingMessage(session: Session, message: Message): void {
    receive(
        session.get(messagesStore),
        session,
        message.channel_id,
        messages => [{ ...message, state: 'sending' }, ...messages],
    )
}

/** Replaces a pending message with what the server answered (the gateway echo may already have done so). */
export function confirmPendingMessage(
    session: Session,
    channelId: string,
    message: Message,
): void {
    editChannel(session, channelId, messages =>
        confirmPending(messages, message),
    )
    expireLocalEmbeds(session, channelId, message.id)
}

export function setPendingState(
    session: Session,
    channelId: string,
    nonce: string,
    state: 'sending' | 'failed',
): void {
    editChannel(session, channelId, messages =>
        messages.map(message =>
            message.state && String(message.nonce) === nonce
                ? { ...message, state }
                : message,
        ),
    )
}

/**
 * MESSAGE_SEND_FAILED for a command's pending message: failed with `reason`, and only the user's to see
 * (MessageStore adds EPHEMERAL to a command's).
 */
export function failPendingMessage(
    session: Session,
    channelId: string,
    nonce: string,
    reason: string,
): void {
    editChannel(session, channelId, messages =>
        messages.map(message =>
            message.state && String(message.nonce) === nonce
                ? {
                      ...message,
                      state: 'failed',
                      interactionError: reason,
                      flags: (message.flags ?? 0) | MessageFlag.EPHEMERAL,
                  }
                : message,
        ),
    )
}

/** Marks a deferred response timed out, so its row is built again with the timeout's text. */
export function timeOutInteraction(
    session: Session,
    channelId: string,
    messageId: string,
): void {
    editChannel(session, channelId, messages =>
        messages.map(message =>
            message.id === messageId
                ? { ...message, interactionTimedOut: true }
                : message,
        ),
    )
}

/** Replaces a pending message's attachments, after one was taken off it. */
export function setPendingAttachments(
    session: Session,
    channelId: string,
    nonce: string,
    attachments: Attachment[],
): void {
    editChannel(session, channelId, messages =>
        messages.map(message =>
            message.state && String(message.nonce) === nonce
                ? { ...message, attachments }
                : message,
        ),
    )
}

export function removePendingMessage(
    session: Session,
    channelId: string,
    nonce: string,
): void {
    editChannel(session, channelId, messages =>
        messages.filter(
            message => !(message.state && String(message.nonce) === nonce),
        ),
    )
}
