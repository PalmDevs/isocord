import { MessageType } from '../../../../core/discord/messages'
import type { Message } from '../../../../stores/readStates'

/** AllowedMentionTypes: what a message's text may ping. */
export const ALLOWED_MENTION_PARSE = ['users', 'roles', 'everyone']

export interface AllowedMentions {
    parse: string[]
    replied_user: boolean
}

/**
 * getAllowedMentionsForMessageEdit: an edit of a reply that did not ping its author says so again, else the server
 * pings the author anew (a reply to yourself would mention you). Anything else sends none and keeps what it had.
 * `referenced` is the message the reply points at, as far as it is loaded.
 */
export function allowedMentionsForEdit(
    message: Message,
    referenced: Message | null | undefined,
): AllowedMentions | undefined {
    if (message.type !== MessageType.REPLY || !referenced) return undefined
    const pinged = message.mentions?.some(
        user => user.id === referenced.author.id,
    )
    if (pinged) return undefined
    return { parse: ALLOWED_MENTION_PARSE, replied_user: false }
}
