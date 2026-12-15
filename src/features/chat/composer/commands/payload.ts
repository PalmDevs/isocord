import { CommandOptionType } from '../../../../core/discord/commands'
import { serializeOptionText } from '../parsing/parse'
import { parseContext } from '../parsing/parseContext'
import { apiValue, parsesAsMessage } from './values'
import type { CommandOptionTypeValue } from '../../../../core/discord/commands'
import type { Session } from '../../../../core/session'
import type { Command } from './catalog'
import type { CommandDraft } from './commandStore'
import type { SentText } from './values'

export interface InteractionOption {
    type: CommandOptionTypeValue
    name: string
    value?: string | number | boolean
    focused?: true
    options?: InteractionOption[]
}

/** The `data` of an APPLICATION_COMMAND or APPLICATION_COMMAND_AUTOCOMPLETE interaction. */
export interface InteractionData {
    version: string
    id: string
    guild_id?: string
    name: string
    type: number
    options: InteractionOption[]
    application_command: unknown
    attachments: unknown[]
    /** A user or message command's user or message. */
    target_id?: string
}

/** Wraps the options in the command's sub-command and group, innermost last, as executeCommand nests them. */
function nest(
    command: Command,
    leaves: InteractionOption[],
): InteractionOption[] {
    const [group, sub] =
        command.path.length === 2 ? command.path : [undefined, command.path[0]]
    if (sub === undefined) return leaves
    const subOption: InteractionOption = {
        type: CommandOptionType.SUB_COMMAND,
        name: sub,
        options: leaves,
    }
    return group === undefined
        ? [subOption]
        : [
              {
                  type: CommandOptionType.SUB_COMMAND_GROUP,
                  name: group,
                  options: [subOption],
              },
          ]
}

/**
 * executeCommand's interaction data. Each option with a value goes in, a file as its index in `fileIndexes`. With
 * `focused`, the autocomplete's: that option carries what is typed, marked focused, and files are left out.
 */
export function interactionData(
    draft: CommandDraft,
    options: {
        focused?: string
        fileIndexes?: Record<string, number>
        /**
         * ApplicationCommandOptionValueParser: a free text option goes through the message parser, so `:name:`
         * and `@name` are sent as markup.
         */
        parse?: (text: string) => string
    } = {},
): InteractionData | null {
    const { command } = draft
    const root = command.root
    if (!root) return null
    const leaves: InteractionOption[] = []
    for (const option of command.options) {
        const { type, name } = option
        if (type === CommandOptionType.ATTACHMENT) {
            const index = options.fileIndexes?.[name]
            if (options.focused === undefined && index !== undefined)
                leaves.push({ type, name, value: index })
            continue
        }
        const raw =
            name === options.focused
                ? (draft.values[name]?.text ?? '')
                : apiValue(option, draft.values[name])
        const value =
            typeof raw === 'string' &&
            name !== options.focused &&
            options.parse &&
            parsesAsMessage(option)
                ? options.parse(raw)
                : raw
        if (value === undefined) continue
        leaves.push(
            name === options.focused
                ? { type, name, value, focused: true }
                : { type, name, value },
        )
    }
    return {
        version: root.version,
        id: root.id,
        guild_id: root.guild_id,
        name: root.name,
        type: root.type,
        options: nest(command, leaves),
        application_command: root,
        attachments: [],
    }
}

/** A text option's value as it is sent in the channel: what `interactionData` sends, and what its length is checked on. */
export function sentTextFor(session: Session, channelId: string): SentText {
    const context = parseContext(session, channelId)
    return text => serializeOptionText(text, context)
}
