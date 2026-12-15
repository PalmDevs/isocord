import { useEffect, useRef } from 'react'
import { CommandOptionType } from '../../../../core/discord/commands'
import IsocordKeys from '../../../../native/IsocordKeys'
import type { FieldEdgeKey } from '../../../../native/IsocordKeys'
import type { CommandField } from './commandField'
import type { CommandDraft } from './commandStore'

/** The `nativeID`s of the pills' fields, which IsocordKeys watches. */
const FIELD_PREFIX = 'commandField.'
const QUERY_FIELD = `${FIELD_PREFIX}query`
const OPTION_FIELD = `${FIELD_PREFIX}option.`

/** The `nativeID` of an option's field, or with null of the field after the pills. */
export const fieldId = (name: string | null) =>
    name === null ? QUERY_FIELD : `${OPTION_FIELD}${name}`

/** The option a field belongs to, null for the field after the pills, undefined for another field. */
function fieldName(nativeId: string): string | null | undefined {
    if (nativeId === QUERY_FIELD) return null
    return nativeId.startsWith(OPTION_FIELD)
        ? nativeId.slice(OPTION_FIELD.length)
        : undefined
}

export interface EdgeKeyHandlers {
    backspace: (name: string | null) => void
}

/**
 * Hardware Backspace, Left and Right at the edges of the pills' fields, which React Native does not report: Backspace
 * as in an empty field, the arrows to the end of the field before or the start of the one after.
 */
export function useEdgeKeys(
    draft: CommandDraft,
    fields: Map<string | null, CommandField>,
    { backspace }: EdgeKeyHandlers,
) {
    const handle = (event: FieldEdgeKey) => {
        const name = fieldName(event.nativeId)
        if (name === undefined || !fields.get(name)?.isFocused()) return
        if (event.key === 'backspace') return backspace(name)
        // The fields in order: the options typed in, then the one after the pills.
        const order: Array<string | null> = [
            ...draft.shown.filter(
                shown =>
                    draft.command.options.find(option => option.name === shown)
                        ?.type !== CommandOptionType.ATTACHMENT,
            ),
            null,
        ]
        const target =
            order[order.indexOf(name) + (event.key === 'left' ? -1 : 1)]
        if (target === undefined) return
        const field = fields.get(target)
        if (!field) return
        const length =
            target === null
                ? draft.query.length
                : (draft.values[target]?.text.length ?? 0)
        field.focus()
        const at = event.key === 'left' ? length : 0
        field.setSelection(at, at)
    }
    // The listener stays for the component's life; the handler it calls is the latest render's.
    const latest = useRef(handle)
    latest.current = handle
    useEffect(
        () =>
            IsocordKeys?.onFieldEdgeKey(FIELD_PREFIX, event =>
                latest.current(event),
            ),
        [],
    )
}
