import {
    AuditLogAction as A,
    auditLogTarget,
    AuditLogChangeKey as K,
} from '../../../../../core/discord/auditLog'
import { t } from '../../../../../i18n'
import { actionKind } from '../auditLogActions'
import { channelLabel } from './context'
import type {
    AuditLogEntry,
    AuditLogPage,
} from '../../../../../stores/auditLog'
import type { AuditLogContext } from './context'

/** ApplicationCommandType.CHAT: a slash command, written with its slash. */
const CHAT_COMMAND = 1

/** Returns the string an entry's change of `key` gives, new side first. */
function changed(entry: AuditLogEntry, key: string): string | undefined {
    const change = entry.changes?.find(c => c.key === key)
    const value = change?.new_value ?? change?.old_value
    return typeof value === 'string' && value ? value : undefined
}

/**
 * The names a page gives by id: its webhooks, threads, events, rules, commands and integrations, and what its
 * deletions removed (GuildSettingsAuditLogStore.deletedTargets).
 */
export function pageNames(page: AuditLogPage): Record<string, string> {
    const names: Record<string, string> = {}
    const add = (id: string | null | undefined, name: string | undefined) => {
        if (id && name) names[id] = name
    }
    for (const entry of page.audit_log_entries)
        if (actionKind(entry.action_type) === 'delete')
            add(entry.target_id, changed(entry, K.NAME))
    for (const item of [
        ...(page.webhooks ?? []),
        ...(page.threads ?? []),
        ...(page.guild_scheduled_events ?? []),
        ...(page.auto_moderation_rules ?? []),
    ])
        add(item.id, item.name)
    for (const command of page.application_commands ?? [])
        add(
            command.id,
            command.name && command.type === CHAT_COMMAND
                ? `/${command.name}`
                : command.name,
        )
    for (const integration of page.integrations ?? []) {
        add(integration.id, integration.name)
        add(integration.application?.id, integration.application?.name)
    }
    return names
}

/** The change that names an entry's target when nothing else does, by target type. */
const NAME_KEYS: Partial<Record<ReturnType<typeof auditLogTarget>, string>> = {
    user: 'nick',
    invite: 'code',
    integration: K.TYPE,
    stage: 'topic',
    onboardingPrompt: 'title',
    voiceStatus: K.STATUS,
}

/** transformLogs' target of an entry, as its title names it: a known name, else the changes', else the id. */
export function targetName(
    entry: AuditLogEntry,
    context: AuditLogContext,
): string {
    const target = auditLogTarget(entry.action_type)
    const id = entry.target_id ?? ''
    const known = () => {
        switch (target) {
            case 'channel':
            case 'overwrite':
            case 'voiceStatus':
                return channelLabel(context, id)
            case 'user':
                return context.user(id)
            case 'role':
                return context.roles[id]?.name
            case 'homeSettings':
                return t('serverSettings.auditLog.serverGuide')
            default:
                return context.named[id]
        }
    }
    if (
        target === 'guild' ||
        target === 'guildProfile' ||
        target === 'guildHome' ||
        target === 'onboarding' ||
        target === 'memberVerification'
    )
        // A prune names nobody.
        return entry.action_type === A.MEMBER_PRUNE ? '' : context.guildName
    return known() ?? changed(entry, NAME_KEYS[target] ?? K.NAME) ?? id
}
