import { useEffect, useRef } from 'react'
import { CommandOptionType } from '../../../../core/discord/commands'
import { useSession, useSessionStore } from '../../../../core/react'
import { t } from '../../../../i18n'
import { frecencyStore, loadFrecency } from '../../../../stores/frecency'
import { useComposer, useComposerState } from '../state/useComposer'
import { findSuggestion, MENTION } from '../suggestions/search'
import { useMemberQuery, useSearchScope } from '../suggestions/useSuggestion'
import { useAutocompleteChoices } from './autocomplete'
import { queryCommands, useChannelCommands } from './catalog'
import { hasValue, startCommand } from './commandStore'
import { isAutocomplete, optionSuggestions } from './optionSearch'
import { commandSections } from './sections'
import { useCommandDraft, useTakesCommands } from './useCommandDraft'
import { parsesAsMessage } from './values'
import type {
    CommandChoice,
    CommandOption,
} from '../../../../stores/commandIndex'
import type { Item, SearchScope } from '../suggestions/search'
import type { AutocompleteChoice } from './autocomplete'
import type { Command } from './catalog'
import type { CommandDraft } from './commandStore'
import type { CommandSection } from './sections'

/** A row of the command autocomplete. */
export type CommandRow =
    | { key: string; kind: 'header'; title: string }
    | { key: string; kind: 'section'; section: CommandSection }
    | {
          key: string
          kind: 'command'
          command: Command
          /** The application's icon: left out under the application's own section header. */
          showIcon: boolean
      }
    | { key: string; kind: 'option'; option: CommandOption }
    | {
          key: string
          kind: 'item'
          option: string
          item: Item
          /** In a text option: the `@name`, `#name` or `:name` it replaces. */
          range?: { start: number; end: number }
      }
    | {
          key: string
          kind: 'choice'
          option: string
          choice: AutocompleteChoice
      }
    | { key: string; kind: 'note'; text: string }

/**
 * A slash at the start of the text, and what follows it up to the cursor at the end: a name, and the names of a
 * sub-command group and sub-command (MAX_SUBCOMMAND_LEVEL).
 */
const SLASH = /^\/(\S*(?: \S+){0,2})$/
/** A mention's own prefix typed into a person, role or channel option: not part of the name searched. */
const MENTION_PREFIX = /^[@#]/
/** `SLASH` with the space typed after it, which picks the first command. */
const SLASH_SPACE = /^\/(\S+(?: \S+){0,2}) $/

/** The command's options for the field after the pills: the required ones still empty, then those not shown yet. */
function optionRows(draft: CommandDraft): CommandRow[] {
    const query = draft.query.trim().toLowerCase()
    const matches = (option: CommandOption) =>
        option.name.toLowerCase().includes(query)
    const required = draft.command.options.filter(
        option =>
            option.required &&
            option.type !== CommandOptionType.ATTACHMENT &&
            !hasValue(draft.values[option.name]) &&
            matches(option),
    )
    const others = draft.command.options.filter(
        option =>
            !option.required &&
            !draft.shown.includes(option.name) &&
            matches(option),
    )
    const section = (title: string, options: CommandOption[]): CommandRow[] =>
        options.length === 0
            ? []
            : [
                  { key: `h:${title}`, kind: 'header', title },
                  ...options.map<CommandRow>(option => ({
                      key: `o:${option.name}`,
                      kind: 'option',
                      option,
                  })),
              ]
    if (required.length === 0) return section(t('commands.options'), others)
    return [
        ...section(t('commands.requiredOptions'), required),
        ...section(t('commands.otherOptions'), others),
    ]
}

/** The choices rows of an option, or the note that the application has none or is still answering. */
function choiceRows(
    option: string,
    choices: ReadonlyArray<CommandChoice> | undefined,
): CommandRow[] {
    if (!choices)
        return [{ key: 'loading', kind: 'note', text: t('commands.loading') }]
    if (choices.length === 0)
        return [{ key: 'none', kind: 'note', text: t('commands.noChoices') }]
    return choices.map(choice => ({
        key: `c:${String(choice.value)}:${choice.name}`,
        kind: 'choice',
        option,
        choice,
    }))
}

/**
 * The `@`, `#` and `:name` autocomplete at the caret of a text option sent as a message (parsesAsMessage), as the
 * message field has it.
 */
function textRows(
    scope: SearchScope,
    option: CommandOption,
    text: string,
    caret: number,
): CommandRow[] | null {
    const found = findSuggestion(scope, text, caret, false)
    if (!found || found.items.length === 0) return null
    return found.items.map(item => ({
        key: item.key,
        kind: 'item',
        option: option.name,
        item,
        range: { start: found.start, end: found.end },
    }))
}

/** The command frecency, loaded from the server once the command list opens. */
function useCommandHistory(wanted: boolean) {
    const session = useSession()
    useEffect(() => {
        if (wanted) loadFrecency(session).catch(() => {})
    }, [session, wanted])
    return useSessionStore(frecencyStore, state => state.commands)
}

/**
 * The command list for what follows the slash: with nothing typed, ApplicationCommandDiscovery's sections, each under
 * its header. Typed, the matches closest first, so the first is what a space picks.
 */
function slashRows(
    commands: Command[],
    query: string,
    history: Parameters<typeof commandSections>[1],
): CommandRow[] | null {
    if (query !== '') {
        const found = queryCommands(commands, query)
        return found.length > 0
            ? found.map(command => ({
                  key: command.key,
                  kind: 'command',
                  command,
                  showIcon: true,
              }))
            : null
    }
    const rows = commandSections(commands, history).flatMap(
        ({ section, commands: inSection }): CommandRow[] => [
            { key: `s:${section.id}`, kind: 'section', section },
            ...inSection.map<CommandRow>(command => ({
                key: `${section.id}:${command.key}`,
                kind: 'command',
                command,
                showIcon: section.kind === 'recent',
            })),
        ],
    )
    return rows.length > 0 ? rows : null
}

/**
 * Starts a command picked or typed: the text and its draft go at once (the pills unmount the input, which would drop
 * its own report of the cleared text), and the custom keyboard closes for the pills.
 */
export function useStartCommand(): (command: Command) => void {
    const session = useSession()
    const composer = useComposer()
    return command => {
        composer.closeCustomKeyboard()
        composer.clearText()
        startCommand(session, composer.channelId, command)
    }
}

/** Picks the first command when a space follows `/name` as it is typed. */
function useSpaceStartsCommand(
    text: string,
    commands: Command[],
    enabled: boolean,
) {
    const start = useStartCommand()
    const previous = useRef(text)
    // biome-ignore lint/correctness/useExhaustiveDependencies: only a new text is a keystroke
    useEffect(() => {
        const before = previous.current
        previous.current = text
        const typed = SLASH_SPACE.exec(text)?.[1]
        if (!enabled || !typed || before !== text.slice(0, -1)) return
        const found = queryCommands(commands, typed)
        // `/config ` goes on to its sub-commands unless a command is called that.
        const exact = found.find(command => command.name === typed)
        const deeper = found.some(command =>
            command.name.startsWith(`${typed} `),
        )
        const pick = exact ?? (deeper ? undefined : found[0])
        if (pick) start(pick)
    }, [text])
}

/**
 * The rows of the command autocomplete: the commands matching a `/` typed at the start of the text, or while a
 * command is filled in, what its focused field suggests. Null when it shows nothing.
 */
export function useCommandRows(): CommandRow[] | null {
    const { channelId } = useComposer()
    const draft = useCommandDraft(channelId)
    const takes = useTakesCommands(channelId)
    const keyboardOpen = useComposerState(state => state.keyboardOpen)
    const text = useComposerState(state => state.text)
    const atEnd = useComposerState(
        state =>
            state.selection.start === state.text.length &&
            state.selection.end === state.text.length,
    )
    const slash = draft || !takes || !atEnd ? null : SLASH.exec(text)
    const { commands } = useChannelCommands(channelId, !!slash || !!draft)
    const history = useCommandHistory(!!slash)
    useSpaceStartsCommand(text, commands, takes && !draft)
    const scope = useSearchScope(channelId)
    const focused = draft?.command.options.find(
        option => option.name === draft.focus,
    )
    const picksPeople =
        focused?.type === CommandOptionType.USER ||
        focused?.type === CommandOptionType.MENTIONABLE
    const picksMention =
        picksPeople ||
        focused?.type === CommandOptionType.ROLE ||
        focused?.type === CommandOptionType.CHANNEL
    const field = focused ? (draft?.values[focused.name]?.text ?? '') : ''
    const typed = picksMention ? field.replace(MENTION_PREFIX, '') : field
    const caret = Math.min(draft?.cursor ?? field.length, field.length)
    const asText = !!focused && parsesAsMessage(focused)
    // An `@` typed in a text option asks for members as the message field does.
    const textMention = asText
        ? MENTION.exec(field.slice(0, caret))?.[1]
        : undefined
    useMemberQuery(
        scope,
        (picksPeople ? typed : textMention)?.toLocaleLowerCase(),
    )
    const autocomplete = useAutocompleteChoices(
        channelId,
        draft,
        focused && isAutocomplete(focused) ? focused.name : null,
    )
    if (slash) return slashRows(commands, slash[1] ?? '', history)
    if (!draft) return null
    // The field after the pills is also where focus rests: its list shows only while it is typed in.
    if (!focused) return keyboardOpen ? optionRows(draft) : null
    if (isAutocomplete(focused)) return choiceRows(focused.name, autocomplete)
    if (scope && asText) return textRows(scope, focused, field, caret)
    const found = scope && optionSuggestions(scope, focused, typed)
    if (!found) return null
    if (found.kind === 'choices')
        return found.choices.length > 0
            ? choiceRows(focused.name, found.choices)
            : null
    return found.items.length > 0
        ? found.items.map(item => ({
              key: item.key,
              kind: 'item',
              option: focused.name,
              item,
          }))
        : null
}
