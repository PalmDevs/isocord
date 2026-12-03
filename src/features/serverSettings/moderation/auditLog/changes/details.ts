import {
    auditLogTarget,
    AuditLogChangeKey as K,
} from '../../../../../core/discord/auditLog'
import { hasMessage } from '../../../../../i18n'
import { hexToRgb } from '../../../../chat/color'
import { systemSpans } from '../../../../chat/system/format'
import { auditChanges } from './normalize'
import { CHANGE_RULES } from './rules'
import type { MessageKey } from '../../../../../i18n'
import type { AuditLogEntry } from '../../../../../stores/auditLog'
import type { Span } from '../../../../chat/rows/rows'
import type { AuditChange, AuditLogContext } from './context'
import type { Rule } from './rules'

/** Marks a span that stands for a custom emoji, followed by its id. */
export const EMOJI_SPAN = ''

/** The change keys whose values are listed under their sentence (renderRoleUpdate, renderPermissionUpdate). */
const LISTED: ReadonlySet<string> = new Set([
    K.ROLES_ADD,
    K.ROLES_REMOVE,
    K.ROLE_IDS,
    K.PERMISSIONS_GRANTED,
    K.PERMISSIONS_DENIED,
    K.PERMISSIONS_RESET,
])

/** One numbered change: its sentence, the roles or permissions under it, and colours after it. */
export interface AuditDetail {
    id: string
    spans: Span[]
    items: string[]
    colors: number[]
}

const display = (value: unknown): string => {
    if (value === undefined || value === null) return ''
    if (typeof value === 'string') return value
    if (Array.isArray(value)) return value.map(display).join(', ')
    if (typeof value === 'object')
        return 'name' in value ? String(value.name) : JSON.stringify(value)
    return String(value)
}

interface ThemeColors {
    primary_color?: number
    secondary_color?: number | null
    tertiary_color?: number | null
}

function swatches({ key, newValue }: AuditChange): number[] {
    if (newValue == null) return []
    if (key === K.COLOR) return [hexToRgb(String(newValue))]
    if (key !== K.COLORS) return []
    const colors = newValue as ThemeColors
    return colors.secondary_color == null
        ? []
        : [
              colors.primary_color,
              colors.secondary_color,
              colors.tertiary_color,
          ].filter(color => color != null)
}

const emoji = (id: unknown) => (id == null ? '' : `${EMOJI_SPAN}${id}`)

/** The `{…Hook}` values of the sentences that name a tag, an emoji or an app. */
function hooks(
    change: AuditChange,
    context: AuditLogContext,
): Record<string, string> {
    const { key, oldValue, newValue } = change
    if (key === K.EMOJI_ID)
        return { oldEmojiHook: emoji(oldValue), newEmojiHook: emoji(newValue) }
    const app = (value: unknown) =>
        context.named[String(value)] ?? display(value)
    const lobby = (newValue ?? oldValue) as { application_id?: string }
    return {
        oldTagHook: display(oldValue),
        newTagHook: display(newValue),
        oldApplicationHook: app(oldValue),
        newApplicationHook: app(newValue),
        applicationHook: app(lobby?.application_id),
        newColorHook: '',
        newColorsHook: swatches(change)
            .map(
                color =>
                    `#${color.toString(16).padStart(6, '0').toUpperCase()}`,
            )
            .join(', '),
    }
}

/** Returns the message of `name`, in the plural form its value or list length asks for. */
function messageKey(name: string, value: unknown): MessageKey | undefined {
    const key = `serverSettings.auditLog.change.${name}`
    if (hasMessage(key)) return key
    const count = Array.isArray(value) ? value.length : Number(value)
    const forms = [
        ...(count === 0 ? ['zero'] : []),
        count === 1 ? 'one' : 'other',
    ]
    return forms.map(form => `${key}.${form}`).find(hasMessage)
}

/** APPLICATION_COMMAND's strings: every key is the id the override is for. */
const commandRule: Rule = ({ newValue }) => {
    if (!newValue) return 'command.removed'
    return (newValue as { permission?: boolean }).permission
        ? 'command.granted'
        : 'command.denied'
}

/** renderChangeDetails: the changes of an entry as sentences. A change without one is left out. */
export function auditDetails(
    entry: AuditLogEntry,
    context: AuditLogContext,
): AuditDetail[] {
    const target = auditLogTarget(entry.action_type)
    const rules = CHANGE_RULES[target]
    return auditChanges(entry, context).flatMap((change, index) => {
        const name =
            change.key === K.REASON
                ? 'reason'
                : target === 'command'
                  ? commandRule(change)
                  : rules?.[change.key]?.(change)
        const key = name && messageKey(name, change.newValue)
        if (!key) return []
        const count = Array.isArray(change.newValue)
            ? change.newValue.length
            : 0
        return {
            id: `${index}-${change.key}`,
            spans: systemSpans({
                key,
                values: {
                    oldValue: display(change.oldValue),
                    newValue: display(change.newValue),
                    subtarget: change.subtarget ?? '',
                    count,
                    ...hooks(change, context),
                },
            }),
            items:
                LISTED.has(change.key) && Array.isArray(change.newValue)
                    ? change.newValue.map(display)
                    : [],
            colors: swatches(change),
        }
    })
}
