import { MessageFlag, MessageType } from '../../../core/discord/messages'
import { snowflakeTimestamp } from '../../../core/discord/snowflake'
import { MINUTE } from '../../../core/time'
import { t } from '../../../i18n'
import { chatLink } from '../links/chatLink'
import { systemSpans } from '../system/format'
import type { Message } from '../../../stores/readStates'
import type { EphemeralRow, InteractionRow, InteractionStatusRow } from './rows'

/** `interaction_metadata` (or the older `interaction`) on an interaction response. */
export interface InteractionMeta {
    name?: string
    user?: {
        id: string
        username: string
        global_name?: string | null
        avatar?: string | null
    }
}

/** How the user who ran a command is drawn: their name in the chat, its colours and their avatar. */
export type InteractionAuthor = Pick<
    InteractionRow,
    'avatarUrl' | 'authorColor' | 'authorColors'
> & { name: string }

/** The command's link hook: it only marks the command's part. The whole line but the name takes `commandUrl`. */
const COMMAND_HOOK = 'command'

/**
 * createExecutedCommand: "{username} used {commandName}" over a slash command or context menu command's
 * response, with the user's avatar. The command name has its slash only for a slash command.
 */
export function executedCommand(
    message: Message & {
        interaction_metadata?: InteractionMeta
        interaction?: InteractionMeta
    },
    author: (user: NonNullable<InteractionMeta['user']>) => InteractionAuthor,
): InteractionRow | undefined {
    const meta = message.interaction_metadata ?? message.interaction
    if (!meta?.name || !meta.user) return undefined
    const user = author(meta.user)
    const command =
        message.type === MessageType.CHAT_INPUT_COMMAND
            ? `/${meta.name}`
            : meta.name
    const userUrl = chatLink.user(meta.user.id)
    return {
        avatarUrl: user.avatarUrl,
        authorColor: user.authorColor,
        authorColors: user.authorColors,
        userUrl,
        // A command still being sent has no interaction data to show yet.
        commandUrl: message.state
            ? undefined
            : chatLink.executedCommand(message.id),
        parts: systemSpans({
            key: 'chat.interaction',
            values: {
                username: user.name,
                usernameOnClick: { url: userUrl },
                commandName: command,
                commandNameOnClick: { url: COMMAND_HOOK },
            },
        }).map(span => ({
            text: span.text,
            role:
                span.link === userUrl
                    ? 'name'
                    : span.link === COMMAND_HOOK
                      ? 'command'
                      : undefined,
        })),
    }
}

/** getInteractionTimeoutTimestamp: a deferred response not edited within 15 minutes has timed out. */
export const INTERACTION_TIMEOUT = 15 * MINUTE

const isCommand = (message: Message) =>
    message.type === MessageType.CHAT_INPUT_COMMAND ||
    message.type === MessageType.CONTEXT_MENU_COMMAND

/** A command's message the user is sending: its interaction status stands in for the sending state. */
export const isPendingCommand = (message: Message) =>
    message.state !== undefined && isCommand(message)

/**
 * createInteractionStatus: SENDING for a command still being sent, FAILED with its reason, and for a deferred
 * response (LOADING) CREATED, "{app} is thinking...", until it times out.
 */
export function interactionStatus(
    message: Message,
): InteractionStatusRow | undefined {
    if (isPendingCommand(message))
        return message.state === 'sending'
            ? { text: t('commands.sending') }
            : {
                  text: message.interactionError ?? t('chat.components.failed'),
                  failed: true,
              }
    if (((message.flags ?? 0) & MessageFlag.LOADING) === 0) return undefined
    if (
        message.interactionTimedOut ||
        snowflakeTimestamp(message.id) + INTERACTION_TIMEOUT < Date.now()
    )
        return { text: t('commands.noResponse'), failed: true }
    return {
        text: t('commands.thinking', {
            applicationName: message.author.username,
        }),
    }
}

/** createEphemeralIndication: "Only you can see this • Dismiss message", the dismiss part deleting it locally. */
export function ephemeralIndication(messageId: string): EphemeralRow {
    return {
        parts: systemSpans({
            key: 'chat.ephemeral',
            values: { handleDelete: { url: chatLink.dismiss(messageId) } },
        }).map(span => ({ text: span.text, url: span.link })),
    }
}
