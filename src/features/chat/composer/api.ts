import { ChannelType } from '../../../core/discord/channelType'
import { logger } from '../../../core/log'
import { channelsStore } from '../../../stores/channels/channels'
import {
    commandDraftStore,
    insertIntoField,
    refocusField,
} from './commands/commandStore'
import { runCommand } from './commands/execute'
import { unparseMessage } from './parsing/parse'
import { parseContext } from './parsing/parseContext'
import { useComposerSlots } from './parsing/slots'
import {
    composerStore,
    endEdit,
    setReply,
    setReplyMention,
    startEdit,
} from './state/composerStore'
import type { Session } from '../../../core/session'
import type { DraftSync } from './input/draftSync'
import type { ComposerInput } from './input/nativeInput'
import type { createSender } from './outbox/sendPress'
import type { ComposerApi, LocalStore } from './state/ComposerContext'

const log = logger('Composer')

interface ApiParts {
    session: Session
    store: LocalStore
    input: ComposerInput
    drafts: DraftSync
    sender: ReturnType<typeof createSender>
    channelId: string
    nativeId: string
    /** Files wait for `uploadAll` to name the channel: a new thread's, a forward's or a share's. */
    deferFiles: boolean
}

/**
 * Whether the composer takes input (ChatInput's `editable`). Every path that inserts text, focuses the input or
 * opens a keyboard stops while it is false, so a tap on a name or a reply cannot bring up the keyboard.
 */
function canSend(store: LocalStore): boolean {
    return store.getState().canSend
}

/** Returns the text half of the API: reading and changing the input's text. */
function textApi(store: LocalStore, input: ComposerInput, drafts: DraftSync) {
    const editable = () => canSend(store)
    const replace: ComposerApi['replaceRange'] = (
        { location, length },
        text,
        options,
    ) => {
        if (!editable()) return
        const next = input.replaceRange(
            location,
            length,
            text,
            options?.keepCursorPosition,
        )
        if (next !== undefined) drafts.changed(next)
    }
    return {
        getText: () => store.getState().text,
        getSelection: () => store.getState().selection,
        flushText: input.flushText,
        insertText: ((text, options) => {
            if (!editable()) return
            const range = options?.range ?? store.getState().selection
            replace(
                { location: range.start, length: range.end - range.start },
                options?.space ? `${text} ` : text,
            )
        }) satisfies ComposerApi['insertText'],
        replaceRange: replace,
        setText: (text: string) => {
            if (editable()) input.setText(text)
        },
        clearText: () => {
            if (editable()) drafts.clear(input.channelId)
        },
        setSelection: (start: number, end = start) =>
            input.setSelection(start, Math.max(0, end - start)),
        blur: input.blur,
    }
}

/** Returns the panel half of the API: the custom keyboard and the media row. */
function panelApi(parts: ApiParts) {
    const { session, store, input, channelId } = parts
    return {
        openCustomKeyboard: (panel: string) => {
            if (!canSend(store)) return
            store.setState({ panel, awaitingKeyboard: false })
            // A command's field gives up the system keyboard itself (CommandInput), and stays the panel's target.
            if (!activeCommand(parts)) input.focus('openCustomKeyboard')
        },
        closeCustomKeyboard: () =>
            store.setState({
                panel: null,
                panelTyping: false,
                awaitingKeyboard: false,
            }),
        openSystemKeyboard: () => {
            if (!canSend(store)) return
            // Close the panel now so it slides away at once; hold its space until the IME arrives when closed.
            store.setState(state => ({
                panel: null,
                panelTyping: false,
                awaitingKeyboard: state.panel !== null && !state.keyboardOpen,
            }))
            if (activeCommand(parts)) refocusField(session, channelId)
            else input.focus('openSystemKeyboard')
        },
        setPanelTyping: (typing: boolean) =>
            store.setState({ panelTyping: typing }),
        toggleMediaRow: () =>
            store.setState(state => ({ mediaRowOpen: !state.mediaRowOpen })),
    }
}

/** Returns the reply and edit half of the API. */
function messageApi(parts: ApiParts) {
    const { session, store, input, drafts, channelId } = parts
    return {
        setReplyTo: ((message, options) => {
            if (message && !canSend(store)) return
            setReply(
                session,
                channelId,
                message && {
                    messageId: message.id,
                    authorId: message.author.id,
                    // Replies in 1-to-1 DMs and to your own messages don't ping by default.
                    shouldMention:
                        options?.mention ??
                        (message.author.id !== session.userId &&
                            session.get(channelsStore).getState().channels[
                                channelId
                            ]?.type !== ChannelType.DM),
                },
            )
            if (message) focusInput(parts)
        }) satisfies ComposerApi['setReplyTo'],
        setReplyMention: (mention: boolean) =>
            setReplyMention(session, channelId, mention),
        setEditing: (message => {
            // handleCancelEditing: the edit ends, and the draft shows again.
            if (!message) return endEdit(session.get(composerStore), channelId)
            if (!canSend(store)) return
            // The draft stays saved while the message is edited. Only the field shows the message, which the
            // edit subscription (`followEdits`) puts in it.
            drafts.keep(channelId)
            startEdit(
                session.get(composerStore),
                channelId,
                message,
                unparseMessage(
                    message.content ?? '',
                    parseContext(session, channelId),
                ),
            )
            input.focus()
        }) satisfies ComposerApi['setEditing'],
    }
}

/** The slash command in the text field's place (useTakesCommands), which takes the keyboards and inserted text. */
function activeCommand({ session, store, drafts, channelId }: ApiParts) {
    const state = store.getState()
    const draft = session.get(commandDraftStore).getState().drafts[channelId]
    return draft &&
        !state.creatingThread &&
        !state.attached &&
        !drafts.editing(channelId)
        ? draft
        : undefined
}

/**
 * Focuses the input, or while a command is filled in, its focused field: the text field stays mounted, hidden, under
 * the pills.
 */
function focusInput(parts: ApiParts): void {
    if (activeCommand(parts)) refocusField(parts.session, parts.channelId)
    else parts.input.focus()
}

/**
 * Runs the chat's slash command in place of the text, with the send button loading while it goes (its files
 * upload first). Returns false when there is none, or this composer takes no commands (useTakesCommands).
 * Slowmode holds a built-in that writes a message, as it holds the send button.
 */
function sendCommand(parts: ApiParts): boolean {
    const { session, store, input, channelId } = parts
    const state = store.getState()
    const draft = activeCommand(parts)
    if (!draft) return false
    if (
        state.sending.includes(channelId) ||
        (draft.command.builtin?.text && state.slowmode > 0)
    )
        return true
    const mark = (sending: boolean) =>
        store.setState(current => ({
            sending: sending
                ? [...current.sending, channelId]
                : current.sending.filter(id => id !== channelId),
        }))
    mark(true)
    void runCommand(session, channelId).finally(() => {
        mark(false)
        // The text field comes back once the command went, and takes the keyboard as it attaches. A command that
        // stays (its problems shown, an upload failed) keeps its own field.
        // With the emoji panel open, it stays: the field takes focus without the system keyboard, as after a message.
        if (!session.get(commandDraftStore).getState().drafts[channelId])
            input.focus(
                store.getState().panel !== null
                    ? 'openCustomKeyboard'
                    : 'focus',
            )
    })
    return true
}

/** Returns the API the composer's parts and the chat use. */
export function createComposerApi(parts: ApiParts): ComposerApi {
    const { session, store, input, drafts, sender, channelId } = parts
    const attachmentsKey = drafts.draftId(channelId)
    const text = textApi(store, input, drafts)
    return {
        channelId,
        nativeId: parts.nativeId,
        attachmentsKey,
        ...text,
        focus: () => {
            if (canSend(store)) focusInput(parts)
        },
        // While a command is filled in, the emoji keyboard's text goes to its focused field.
        insertText: (inserted, options) => {
            if (!canSend(store)) return
            if (activeCommand(parts))
                insertIntoField(
                    session,
                    channelId,
                    options?.space ? `${inserted} ` : inserted,
                )
            else text.insertText(inserted, options)
        },
        ...panelApi(parts),
        ...messageApi(parts),
        addAttachments: attachments => {
            if (!canSend(store)) return
            const handler = useComposerSlots.getState().addAttachments
            if (!handler) return log.warn('No uploader registered')
            handler(
                {
                    session,
                    channelId,
                    key: attachmentsKey,
                    defer: parts.deferFiles,
                },
                attachments,
            )
        },
        send: () => {
            if (!sendCommand(parts)) void sender.send()
        },
        sendSticker: (sticker, flightId) =>
            canSend(store)
                ? sender.sendSticker(sticker, flightId)
                : Promise.resolve(false),
        sendGif: (gif, flightId) =>
            canSend(store)
                ? sender.sendGif(gif, flightId)
                : Promise.resolve(false),
    }
}
