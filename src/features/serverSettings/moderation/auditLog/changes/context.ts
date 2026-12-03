import type { Channel } from '../../../../../stores/channels/channels'
import type { Role } from '../../../../../stores/guilds'

/** What the ids in an entry resolve against. A lookup answers undefined for what the client doesn't know. */
export interface AuditLogContext {
    guildId: string
    guildName: string
    roles: Record<string, Role>
    channels: Record<string, Channel>
    user: (id: string) => string | undefined
    /** The names the loaded pages gave: webhooks, threads, integrations and deleted targets. */
    named: Record<string, string>
}

/** Returns a channel's name as the reference writes it, with `#` before all but categories. */
export function channelLabel(
    context: AuditLogContext,
    id: string,
): string | undefined {
    const channel = context.channels[id]
    return channel?.name ? `#${channel.name}` : context.named[id]
}

/** A change as it is worded: its values readable, and one change per sentence. */
export interface AuditChange {
    key: string
    oldValue?: unknown
    newValue?: unknown
    /** Who or what a permission change is for. */
    subtarget?: string
    /** An invite's `max_age` that never runs out. */
    never?: boolean
}

/** Applies `format` to each side of a change that has a value. */
export const mapValues = (
    change: AuditChange,
    format: (value: unknown) => unknown,
): AuditChange => ({
    ...change,
    oldValue:
        change.oldValue == null ? change.oldValue : format(change.oldValue),
    newValue:
        change.newValue == null ? change.newValue : format(change.newValue),
})
