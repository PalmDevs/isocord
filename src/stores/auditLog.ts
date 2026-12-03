import { Endpoint } from '../core/api/paths'
import type { Session } from '../core/session'
import type { User } from './users'

/** The most entries one page of the audit log holds. */
export const AUDIT_LOG_PAGE_SIZE = 50

export interface AuditLogChange {
    key: string
    old_value?: unknown
    new_value?: unknown
}

export interface AuditLogEntry {
    id: string
    user_id: string | null
    target_id: string | null
    action_type: number
    changes?: AuditLogChange[]
    reason?: string
    /**
     * The entry's extra info: a count, a channel, the members a prune removed, the overwrite's role or member.
     * Discord sends numbers as strings.
     */
    options?: {
        id?: string
        type?: string
        role_name?: string
        status?: string
        application_id?: string
        auto_moderation_rule_name?: string
        count?: string
        channel_id?: string
        members_removed?: string
        delete_member_days?: string
    }
}

/** Something an entry may name that the client keeps no store of. */
interface AuditLogNamed {
    id: string
    name?: string
}

export interface AuditLogPage {
    audit_log_entries: AuditLogEntry[]
    users: User[]
    webhooks?: AuditLogNamed[]
    threads?: AuditLogNamed[]
    guild_scheduled_events?: AuditLogNamed[]
    auto_moderation_rules?: AuditLogNamed[]
    application_commands?: (AuditLogNamed & { type?: number })[]
    integrations?: (AuditLogNamed & { application?: AuditLogNamed })[]
}

/** What the audit log is narrowed to: the entries of one user, of one action, or both. */
export interface AuditLogFilter {
    userId: string | null
    action: number | null
}

/**
 * One page of a server's audit log, newest first, of the entries before the entry id `before`, narrowed by
 * `filter` (AuditLogActionCreators.fetchLogs' `user_id` and `action_type`).
 */
export const fetchAuditLog = (
    session: Session,
    guildId: string,
    filter: AuditLogFilter,
    before?: string,
): Promise<AuditLogPage> =>
    session.rest.get<AuditLogPage>(Endpoint.guildAuditLogs(guildId), {
        query: {
            limit: AUDIT_LOG_PAGE_SIZE,
            before,
            user_id: filter.userId ?? undefined,
            action_type: filter.action ?? undefined,
        },
    })
