import { createStore } from 'zustand/vanilla'
import { CommandOptionType } from '../../../../core/discord/commands'
import { defineStore } from '../../../../core/session'
import { clearAttachments } from '../../../upload'
import type { Session } from '../../../../core/session'
import type { Command } from './catalog'

/** A value picked from the suggestions rather than typed. */
export type PickedValue =
    | { kind: 'choice'; name: string; value: string | number }
    | { kind: 'user'; id: string; name: string }
    | { kind: 'role'; id: string; name: string; color?: number }
    | { kind: 'channel'; id: string; name: string }

export interface OptionDraft {
    /** What is typed in the option's field: its value, or beside a picked value, a search for another. */
    text: string
    picked?: PickedValue
}

/** A command being filled in, like the reference's ApplicationCommandStore channel state. */
export interface CommandDraft {
    command: Command
    /** The options shown as pills, in order: the required ones, then those added. */
    shown: string[]
    values: Record<string, OptionDraft>
    /**
     * The option whose field has the keyboard, or null for the field after the pills. An attachment option, which
     * has no field, while its file panel floats over the chat (FilePanel).
     */
    focus: string | null
    /** What is typed in the field after the pills: it searches the options to add. */
    query: string
    /** The options left holding a value: their problems show from then on. */
    touched: string[]
    /** Sending was tried while an option had a problem: every option's problem shows. */
    attempted: boolean
    /** Raised to hand the focused field the system keyboard again, as the emoji keyboard closes. */
    refocus: number
    /** The caret in the focused option's typed text, where inserted text goes. Null: its end. */
    cursor: number | null
}

interface CommandDraftState {
    /** By channel. */
    drafts: Record<string, CommandDraft>
}

/** The command being filled in, by channel. In memory only, like the reference's. */
export const commandDraftStore = defineStore('commandDrafts', () =>
    createStore<CommandDraftState>(() => ({ drafts: {} })),
)

/** The upload list of an attachment option's file. */
export const commandFileKey = (channelId: string, optionName: string) =>
    `command.${channelId}.${optionName}`

/** Whether the option's field holds something. */
export const hasValue = (value: OptionDraft | undefined) =>
    !!value && (value.picked !== undefined || value.text.trim() !== '')

/** An option filled in through a field: everything but a file. */
const typed = (draft: CommandDraft, name: string) =>
    draft.command.options.find(option => option.name === name)?.type !==
    CommandOptionType.ATTACHMENT

/** The first required option still empty, or null for the field after the pills. */
export function nextFocus(draft: CommandDraft): string | null {
    return (
        draft.shown.find(
            name =>
                typed(draft, name) &&
                draft.command.options.find(option => option.name === name)
                    ?.required &&
                !hasValue(draft.values[name]),
        ) ?? null
    )
}

function update(
    session: Session,
    channelId: string,
    change: (draft: CommandDraft) => CommandDraft | null,
) {
    session.get(commandDraftStore).setState(state => {
        const draft = state.drafts[channelId]
        if (!draft) return state
        const next = change(draft)
        const { [channelId]: _old, ...rest } = state.drafts
        return { drafts: next ? { ...rest, [channelId]: next } : rest }
    })
}

/**
 * Starts filling in `command`: its required options show at once, with any `values` given (a command opened again),
 * and the first empty one has the keyboard.
 */
export function startCommand(
    session: Session,
    channelId: string,
    command: Command,
    values: Record<string, OptionDraft> = {},
): void {
    // A command started over another (a tapped mention, Open Command) drops the other's files.
    endCommand(session, channelId)
    const draft: CommandDraft = {
        command,
        shown: command.options
            .filter(option => option.required || option.name in values)
            .map(option => option.name),
        values,
        focus: null,
        query: '',
        touched: [],
        attempted: false,
        refocus: 0,
        cursor: null,
    }
    draft.focus = nextFocus(draft)
    session.get(commandDraftStore).setState(state => ({
        drafts: { ...state.drafts, [channelId]: draft },
    }))
}

/** Drops the channel's command and the files picked for it. */
export function endCommand(session: Session, channelId: string): void {
    const draft = session.get(commandDraftStore).getState().drafts[channelId]
    if (!draft) return
    for (const option of draft.command.options)
        if (option.type === CommandOptionType.ATTACHMENT)
            clearAttachments(session, commandFileKey(channelId, option.name))
    update(session, channelId, () => null)
}

/** Types into an option. A value picked for it stays until another is picked: the text searches for one. */
export function setOptionText(
    session: Session,
    channelId: string,
    name: string,
    text: string,
): void {
    update(session, channelId, draft => ({
        ...draft,
        values: {
            ...draft.values,
            [name]: { text, picked: draft.values[name]?.picked },
        },
    }))
}

/**
 * Inserts text into the focused field at its caret, as the emoji keyboard does while a command is filled in. A field
 * that reports no caret (a TextInput, which loses focus to the panel) takes it at its end.
 */
export function insertIntoField(
    session: Session,
    channelId: string,
    text: string,
): void {
    update(session, channelId, draft => {
        // A focused attachment option takes no text.
        if (draft.focus === null || !typed(draft, draft.focus))
            return { ...draft, query: draft.query + text }
        const value = draft.values[draft.focus]
        const current = value?.text ?? ''
        const at = Math.min(draft.cursor ?? current.length, current.length)
        return {
            ...draft,
            cursor: draft.cursor === null ? null : at + text.length,
            values: {
                ...draft.values,
                [draft.focus]: {
                    text: current.slice(0, at) + text + current.slice(at),
                    picked: value?.picked,
                },
            },
        }
    })
}

/** The focused field's caret, as its native field reports it. */
export function setCursor(
    session: Session,
    channelId: string,
    cursor: number,
): void {
    update(session, channelId, draft =>
        draft.cursor === cursor ? draft : { ...draft, cursor },
    )
}

/**
 * Replaces `start` to `end` of an option's text: a picked suggestion over the `:name`, `@name` or `#name` typed. The
 * caret goes after it.
 */
export function replaceInField(
    session: Session,
    channelId: string,
    name: string,
    { start, end }: { start: number; end: number },
    text: string,
): void {
    update(session, channelId, draft => {
        const current = draft.values[name]
        const typed = current?.text ?? ''
        return {
            ...draft,
            cursor:
                draft.focus === name && draft.cursor !== null
                    ? start + text.length
                    : draft.cursor,
            values: {
                ...draft.values,
                [name]: {
                    text: typed.slice(0, start) + text + typed.slice(end),
                    picked: current?.picked,
                },
            },
        }
    })
}

/** Gives the focused field the system keyboard again. */
export function refocusField(session: Session, channelId: string): void {
    update(session, channelId, draft => ({
        ...draft,
        refocus: draft.refocus + 1,
    }))
}

/** Types into the field after the pills. */
export function setQuery(
    session: Session,
    channelId: string,
    query: string,
): void {
    update(session, channelId, draft => ({ ...draft, query }))
}

/** Takes the picked value off an option, as Backspace does on its empty field. */
export function clearPicked(
    session: Session,
    channelId: string,
    name: string,
): void {
    update(session, channelId, draft => ({
        ...draft,
        values: {
            ...draft.values,
            [name]: { text: draft.values[name]?.text ?? '' },
        },
    }))
}

/** Picks the option's value, then moves to the next empty required option or the field after the pills. */
export function pickOption(
    session: Session,
    channelId: string,
    name: string,
    picked: PickedValue,
): void {
    update(session, channelId, draft => {
        const next = {
            ...draft,
            values: { ...draft.values, [name]: { text: '', picked } },
        }
        return moveFocus(next, nextFocus(next))
    })
}

/** Shows an option's pill, adding an optional one, and focuses it: its field, or an attachment's file panel. */
export function showOption(
    session: Session,
    channelId: string,
    name: string,
): void {
    update(session, channelId, draft => ({
        ...draft,
        shown: draft.shown.includes(name)
            ? draft.shown
            : [...draft.shown, name],
        focus: name,
        query: '',
    }))
}

/**
 * Removes an optional option's pill. Removed while focused, the pill before it, or the field after the pills, takes
 * the keyboard.
 */
export function removeOption(
    session: Session,
    channelId: string,
    name: string,
): void {
    const draft = session.get(commandDraftStore).getState().drafts[channelId]
    const option = draft?.command.options.find(other => other.name === name)
    if (!draft || option?.required) return
    if (option?.type === CommandOptionType.ATTACHMENT)
        clearAttachments(session, commandFileKey(channelId, name))
    update(session, channelId, current => {
        const index = current.shown.indexOf(name)
        const { [name]: _removed, ...values } = current.values
        const shown = current.shown.filter(other => other !== name)
        const before = shown
            .slice(0, Math.max(index, 0))
            .reverse()
            .find(other => typed(current, other))
        const focus = current.focus === name ? (before ?? null) : current.focus
        return { ...current, shown, values, focus }
    })
}

/**
 * Gives an option's field, or with null the field after the pills, the keyboard. A search typed beside a picked
 * value goes when its field loses the focus.
 */
export function setFocus(
    session: Session,
    channelId: string,
    focus: string | null,
): void {
    update(session, channelId, draft =>
        draft.focus === focus ? draft : moveFocus(draft, focus),
    )
}

/** Moves the focus. The option left is touched if it holds a value, and a search typed beside its picked value goes. */
function moveFocus(draft: CommandDraft, focus: string | null): CommandDraft {
    const from = draft.focus
    const left = from === null ? undefined : draft.values[from]
    // The caret was in the field left.
    if (from === null || !hasValue(left))
        return { ...draft, focus, cursor: null }
    const touched = draft.touched.includes(from)
        ? draft.touched
        : [...draft.touched, from]
    const values =
        left?.picked && left.text
            ? { ...draft.values, [from]: { text: '', picked: left.picked } }
            : draft.values
    return { ...draft, focus, touched, values, cursor: null }
}

/** A send tried with a problem: every problem shows, and the first problem's option gets the keyboard. */
export function showProblems(
    session: Session,
    channelId: string,
    name: string,
): void {
    update(session, channelId, draft => {
        const next = { ...draft, attempted: true }
        return typed(draft, name) && draft.shown.includes(name)
            ? moveFocus(next, name)
            : next
    })
}
