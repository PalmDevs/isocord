import { MessageType } from '../../core/discord/messages'
import type { Message } from '../readStates'

/**
 * Changes the message that replies to `ids` carry (ReferencedMessageStore MESSAGE_UPDATE, MESSAGE_DELETE).
 * Returns `messages` itself when no reply changed.
 */
export function withReferencesChanged(
    messages: Message[],
    ids: Set<string>,
    change: (
        referenced: Message | null | undefined,
    ) => Message | null | undefined,
): Message[] {
    let changed = false
    const next = messages.map(message => {
        const id = message.message_reference?.message_id
        if (message.type !== MessageType.REPLY || !id || !ids.has(id))
            return message
        const referenced = change(message.referenced_message)
        if (referenced === message.referenced_message) return message
        changed = true
        return { ...message, referenced_message: referenced }
    })
    return changed ? next : messages
}

/** Marks the message that replies to `ids` carry as deleted: the API's `null`. */
export const withReferencesDeleted = (messages: Message[], ids: Set<string>) =>
    withReferencesChanged(messages, ids, () => null)
