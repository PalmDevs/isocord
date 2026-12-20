import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../../../../core/api/paths'
import {
    AttachmentFlag,
    MessageFlag,
    MessageType,
    maxMessageLength,
    SPOILER_FILENAME_PREFIX,
} from '../../../../core/discord/messages'
import { snowflakeFromTimestamp } from '../../../../core/discord/snowflake'
import { useSessionStore } from '../../../../core/react'
import { defineStore } from '../../../../core/session'
import { t } from '../../../../i18n'
import IsocordExpressionFlight from '../../../../native/IsocordExpressionFlight'
import { channelsStore } from '../../../../stores/channels/channels'
import {
    addPendingMessage,
    confirmPendingMessage,
    findMessage,
    messagesStore,
    removePendingMessage,
    setPendingAttachments,
    setPendingState,
} from '../../../../stores/messages/messages'
import { jumpToPresent } from '../../../../stores/messages/messageWindows'
import { usersStore } from '../../../../stores/users'
import {
    clearAttachments,
    moveAttachments,
    removeAttachment,
    retryAttachment,
    uploadAll,
    uploadsStore,
} from '../../../upload'
import { toast } from '../toast'
import {
    ALLOWED_MENTION_PARSE,
    allowedMentionsForEdit,
} from './allowedMentions'
import type { Session } from '../../../../core/session'
import type {
    Attachment,
    Embed,
    StickerItem,
} from '../../../../stores/messages/messageTypes'
import type { Message } from '../../../../stores/readStates'
import type { MessageAttachment, PendingAttachment } from '../../../upload'
import type { AllowedMentions } from './allowedMentions'

/** What a reply points at. */
export interface ReplyTarget {
    messageId: string
    authorId: string
    /** Whether the reply pings the author. The reference's toggle starts on. */
    shouldMention: boolean
}

/** A message for `send`. */
interface Outgoing {
    content: string
    /** `@silent`: no push notifications or unread badge for the recipients. */
    silent: boolean
    reply?: ReplyTarget
    /** The upload list whose files go with the message. They upload for the channel the message goes to. */
    files?: string
    /** Local-only embeds rendered while pending (not posted to Discord). */
    previewEmbeds?: Embed[]
    /** Staged picker flight id bound to the pending message's nonce. */
    flightId?: string
    /** Read out with text-to-speech (the /tts command). */
    tts?: boolean
    /** Its one file is a recorded voice message (VoiceMessageButton's sendMessage). */
    voiceMessage?: boolean
}

interface SendBody {
    content: string
    nonce: string
    tts: boolean
    flags?: number
    attachments?: MessageAttachment[]
    message_reference?: {
        message_id: string
        channel_id: string
        guild_id?: string
    }
    allowed_mentions?: AllowedMentions
}

/** A session's sends in flight. */
interface Work {
    /** Bodies of pending or failed messages, by nonce, so a retry sends exactly the same thing. */
    bodies: Map<string, SendBody>
    /** Messages whose edit is on its way, so a second tap does not save it twice. */
    savingEdits: Set<string>
}

const sessionWork = new WeakMap<Session, Work>()

function work(session: Session): Work {
    let state = sessionWork.get(session)
    if (!state) {
        state = {
            bodies: new Map(),
            savingEdits: new Set(),
        }
        sessionWork.set(session, state)
    }
    return state
}

/** When this launch last sent in each channel, which is all that is known of slowmode cooldowns. */
const outboxStore = defineStore('outbox', () =>
    createStore<{ lastSent: Record<string, number> }>(() => ({ lastSent: {} })),
)

/** Returns when this launch last sent in the channel, or undefined. */
export function useLastSent(channelId: string): number | undefined {
    return useSessionStore(outboxStore, state => state.lastSent[channelId])
}

/** Starts the channel's slowmode cooldown: a message was sent, or a post was made in a forum. */
export function noteSent(session: Session, channelId: string) {
    session.get(outboxStore).setState(state => ({
        lastSent: { ...state.lastSent, [channelId]: Date.now() },
    }))
}

let sequence = 0

/** A snowflake from the current time, unique per message (the low bits count up within a millisecond). */
export function createNonce(): string {
    sequence = (sequence + 1) % 4096
    return (
        BigInt(snowflakeFromTimestamp(Date.now())) + BigInt(sequence)
    ).toString()
}

/** Returns whether the content fits the user's length limit. Toasts when not. */
export function fitsLength(session: Session, content: string): boolean {
    const premium = session.get(usersStore).getState().users[
        session.userId
    ]?.premium_type
    const max = maxMessageLength(premium)
    if (content.length <= max) return true
    toast(t('composer.tooLong', { length: content.length, max }))
    return false
}

/** The upload list of a message being sent, by its nonce: the composer's is free for the next message. */
const filesOf = (session: Session, nonce: string) =>
    session.get(uploadsStore).getState().channels[nonce]

/**
 * Sends a message. It shows at once as pending, uploads its files, and becomes the real message when the server
 * answers (or the gateway echoes it). On failure it stays as a failed message to retry or delete. Returns false when
 * nothing was sent: no content or files, or a file that already failed, which stays in the strip with a retry button.
 */
export function send(
    session: Session,
    channelId: string,
    outgoing: Outgoing,
): boolean {
    const files =
        (outgoing.files !== undefined &&
            session.get(uploadsStore).getState().channels[outgoing.files]) ||
        []
    if (files.some(file => file.state === 'error')) {
        toast(t('composer.uploadFailed'))
        return false
    }
    if (outgoing.content.length === 0 && files.length === 0) return false
    const nonce = createNonce()
    const body = sendBody(session, channelId, nonce, outgoing)
    work(session).bodies.set(nonce, body)
    if (outgoing.files !== undefined && files.length > 0)
        moveAttachments(session, outgoing.files, nonce)
    addPendingMessage(
        session,
        pendingMessage(session, channelId, body, files, outgoing.previewEmbeds),
    )
    if (outgoing.flightId)
        IsocordExpressionFlight?.bind(outgoing.flightId, nonce)
    // Sent from a jumped-to window: back to the present, where the message belongs (the pending one is kept).
    void jumpToPresent(session, channelId)
    void deliver(session, channelId, nonce)
    return true
}

/** Uploads a pending message's files, then posts it. */
async function deliver(
    session: Session,
    channelId: string,
    nonce: string,
): Promise<void> {
    const body = work(session).bodies.get(nonce)
    if (!body) return
    if (filesOf(session, nonce)) {
        const unfollow = followFiles(session, channelId, nonce)
        try {
            const attachments = await uploadAll(session, nonce, channelId)
            body.attachments = attachments.length > 0 ? attachments : undefined
        } catch {
            // The files are kept for the retry.
            setPendingState(session, channelId, nonce, 'failed')
            return
        } finally {
            unfollow()
        }
    }
    // Discarded while its files went up.
    if (!work(session).bodies.has(nonce)) return
    await post(session, channelId, nonce)
}

/** Keeps a pending message's files at their sizes, which are only known once a file is prepared. */
function followFiles(
    session: Session,
    channelId: string,
    nonce: string,
): () => void {
    const sizesOf = (files: PendingAttachment[] = []) =>
        files.map(file => `${file.id}:${file.width}x${file.height}`).join()
    let shown = sizesOf(filesOf(session, nonce))
    return session.get(uploadsStore).subscribe(() => {
        const files = filesOf(session, nonce)
        const sizes = sizesOf(files)
        if (!files || sizes === shown) return
        shown = sizes
        setPendingAttachments(session, channelId, nonce, files.map(toPreview))
    })
}

function sendBody(
    session: Session,
    channelId: string,
    nonce: string,
    { content, silent, reply, tts = false, voiceMessage }: Outgoing,
): SendBody {
    const body: SendBody = { content, nonce, tts }
    if (silent) body.flags = MessageFlag.SUPPRESS_NOTIFICATIONS
    if (voiceMessage) body.flags = MessageFlag.IS_VOICE_MESSAGE
    if (!reply) return body
    body.message_reference = {
        message_id: reply.messageId,
        channel_id: channelId,
        guild_id: session.get(channelsStore).getState().channels[channelId]
            ?.guild_id,
    }
    // Replying without a ping still lets the message mention whoever it writes out.
    if (!reply.shouldMention)
        body.allowed_mentions = {
            parse: ALLOWED_MENTION_PARSE,
            replied_user: false,
        }
    return body
}

/** The message shown while the server has not answered. Its id is the nonce. */
function pendingMessage(
    session: Session,
    channelId: string,
    body: SendBody,
    files: PendingAttachment[],
    previewEmbeds?: Embed[],
    stickers?: StickerItem[],
): Message {
    const author = session.get(usersStore).getState().users[session.userId]
    const reference = body.message_reference
    const referenced = reference
        ? session
              .get(messagesStore)
              .getState()
              .channels[channelId]?.messages.find(
                  message => message.id === reference.message_id,
              )
        : undefined
    return {
        id: body.nonce,
        channel_id: channelId,
        guild_id: session.get(channelsStore).getState().channels[channelId]
            ?.guild_id,
        author: author ?? { id: session.userId, username: '', avatar: null },
        content: body.content,
        timestamp: new Date().toISOString(),
        type: reference ? MessageType.REPLY : MessageType.DEFAULT,
        nonce: body.nonce,
        flags: body.flags,
        message_reference: reference,
        referenced_message: referenced,
        // The server's echo lists the replied-to author when the reply pings them; the reply preview's "@" reads it.
        mentions:
            // Not for a reply to yourself, which would highlight it as a mention until the echo.
            referenced &&
            referenced.author.id !== session.userId &&
            body.allowed_mentions?.replied_user !== false
                ? [referenced.author]
                : [],
        attachments: files.map(toPreview),
        embeds: previewEmbeds ?? [],
        ...(stickers?.length ? { sticker_items: stickers } : {}),
        reactions: [],
    }
}

/** What the pending message shows for a file while the server has not answered: the local file. */
function toPreview(item: PendingAttachment, index: number): Attachment {
    return {
        id: String(index),
        upload_id: item.id,
        filename: (item.spoiler ? SPOILER_FILENAME_PREFIX : '') + item.filename,
        size: item.size,
        url: item.previewUri,
        proxy_url: item.previewUri,
        width: item.width || null,
        height: item.height || null,
        content_type: item.mimeType,
        description: item.description || undefined,
        flags: item.spoiler ? AttachmentFlag.IS_SPOILER : undefined,
        // A voice message plays in its own player at once.
        ...(item.waveform
            ? { duration_secs: item.durationSecs, waveform: item.waveform }
            : {}),
    }
}

async function post(
    session: Session,
    channelId: string,
    nonce: string,
): Promise<void> {
    const { bodies } = work(session)
    const body = bodies.get(nonce)
    if (!body) return
    try {
        const message = await session.rest.post<Message>(
            Endpoint.channelMessages(channelId),
            { body },
        )
        bodies.delete(nonce)
        clearAttachments(session, nonce)
        noteSent(session, channelId)
        confirmPendingMessage(session, channelId, message)
    } catch {
        // The body is kept for the retry.
        setPendingState(session, channelId, nonce, 'failed')
    }
}

/** Sends a failed message again, with the files that did not upload. */
export function retryMessage(
    session: Session,
    channelId: string,
    nonce: string,
): void {
    if (!work(session).bodies.has(nonce)) return
    for (const file of filesOf(session, nonce) ?? [])
        if (file.state === 'error') retryAttachment(session, file.id)
    setPendingState(session, channelId, nonce, 'sending')
    void deliver(session, channelId, nonce)
}

/** Drops a message that failed, or whose files are still uploading. */
export function discardMessage(
    session: Session,
    channelId: string,
    nonce: string,
): void {
    work(session).bodies.delete(nonce)
    for (const file of filesOf(session, nonce) ?? [])
        removeAttachment(session, file.id)
    clearAttachments(session, nonce)
    removePendingMessage(session, channelId, nonce)
}

/** Returns whether a pending message still has files to upload. */
export const isUploading = (session: Session, nonce: string): boolean =>
    filesOf(session, nonce)?.some(file => file.state !== 'uploaded') ?? false

/** onCancelUploadItem: takes a file off a message while its files upload. Nothing left to send drops the message. */
export function cancelUpload(
    session: Session,
    channelId: string,
    nonce: string,
    id: string,
): void {
    const body = work(session).bodies.get(nonce)
    const files = filesOf(session, nonce)
    // Without a file still on its way the message is being posted with all of them.
    if (!body || !files || !isUploading(session, nonce)) return
    const left = files.filter(file => file.id !== id)
    if (left.length === 0 && body.content.length === 0) {
        discardMessage(session, channelId, nonce)
        return
    }
    removeAttachment(session, id)
    setPendingAttachments(session, channelId, nonce, left.map(toPreview))
}

/** editMessage's request body: the text, and the mentions that keep the reply's ping as it was. */
function editBody(
    session: Session,
    channelId: string,
    edited: Message,
    content: string,
): { content: string; allowed_mentions?: AllowedMentions } {
    const state = session.get(messagesStore).getState()
    // The message as it is now: the one the edit began on may predate a MESSAGE_UPDATE.
    const message = findMessage(state, channelId, edited.id) ?? edited
    const referencedId = message.message_reference?.message_id
    const referenced =
        message.referenced_message ??
        (referencedId && message.referenced_message !== null
            ? findMessage(state, channelId, referencedId)
            : undefined)
    const allowed = allowedMentionsForEdit(message, referenced)
    return allowed ? { content, allowed_mentions: allowed } : { content }
}

/**
 * Saves an edit. The new content arrives with MESSAGE_UPDATE. Resolves false while the edit is already saving, or
 * when the server refused it (toasted). Unchanged content saves nothing and resolves true.
 */
export async function saveEdit(
    session: Session,
    channelId: string,
    message: Message,
    content: string,
): Promise<boolean> {
    const { savingEdits } = work(session)
    if (savingEdits.has(message.id)) return false
    if (content === message.content) return true
    savingEdits.add(message.id)
    try {
        await session.rest.patch(
            Endpoint.channelMessage(channelId, message.id),
            { body: editBody(session, channelId, message, content) },
        )
        return true
    } catch {
        toast(t('composer.editFailed'))
        return false
    } finally {
        savingEdits.delete(message.id)
    }
}

/** Sends a sticker as its own message, showing it as pending until the server confirms it. Resolves false when refused. */
export async function sendSticker(
    session: Session,
    channelId: string,
    sticker: StickerItem,
    flightId?: string,
): Promise<boolean> {
    const nonce = createNonce()
    const body: SendBody = {
        content: '',
        nonce,
        tts: false,
    }
    addPendingMessage(
        session,
        pendingMessage(session, channelId, body, [], undefined, [sticker]),
    )
    if (flightId) IsocordExpressionFlight?.bind(flightId, nonce)
    void jumpToPresent(session, channelId)
    try {
        const message = await session.rest.post<Message>(
            Endpoint.channelMessages(channelId),
            {
                body: {
                    ...body,
                    sticker_ids: [sticker.id],
                },
            },
        )
        noteSent(session, channelId)
        confirmPendingMessage(session, channelId, message)
        return true
    } catch {
        removePendingMessage(session, channelId, nonce)
        return false
    }
}
