import { AuditLogChangeKey as K } from '../../../../../core/discord/auditLog'
import { t } from '../../../../../i18n'
import { channelLabel, mapValues } from './context'
import { automodActionName, eventName, triggerName } from './values'
import type { AuditChange, AuditLogContext } from './context'

const LIST_KEYS: ReadonlySet<string> = new Set([
    K.ADD_KEYWORDS,
    K.REMOVE_KEYWORDS,
    K.ADD_REGEX,
    K.REMOVE_REGEX,
    K.ADD_ALLOW_LIST,
    K.REMOVE_ALLOW_LIST,
])

const quoted = (value: unknown) =>
    Array.isArray(value)
        ? value.map(item => `'${item}'`).join(', ')
        : JSON.stringify(value)

function metadata(value: unknown) {
    const words = (value as { keyword_filter?: unknown[] }).keyword_filter
    return words
        ? t('serverSettings.auditLog.value.keywords', {
              newValue: quoted(words),
          })
        : JSON.stringify(value)
}

const names = (value: unknown, name: (id: string) => string | undefined) =>
    (value as string[]).flatMap(id => name(id) ?? []).join(', ') ||
    t('serverSettings.auditLog.value.none')

/** transformLogs' rewrites of an AutoMod rule's changes. */
export function transformAutomod(
    change: AuditChange,
    context: AuditLogContext,
): AuditChange {
    if (LIST_KEYS.has(change.key)) return mapValues(change, quoted)
    switch (change.key) {
        case K.ACTIONS:
            return mapValues(change, actions =>
                (actions as { type: number }[])
                    .map(action => automodActionName(action.type))
                    .join(', '),
            )
        case K.EVENT_TYPE:
            return mapValues(change, eventName)
        case K.TRIGGER_TYPE:
            return mapValues(change, triggerName)
        case K.TRIGGER_METADATA:
            return mapValues(change, metadata)
        case K.EXEMPT_CHANNELS:
            return mapValues(change, ids =>
                names(ids, id => channelLabel(context, id)),
            )
        case K.EXEMPT_ROLES:
            return mapValues(change, ids =>
                names(ids, id => context.roles[id]?.name),
            )
        default:
            return change
    }
}
