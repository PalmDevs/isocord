import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../core/api/paths'
import { logger } from '../core/log'
import { defineStore } from '../core/session'
import type { CommandOptionTypeValue } from '../core/discord/commands'
import type { Session } from '../core/session'

const log = logger('CommandIndex')

/** _fetchApplicationCommandIndex: a 202 (the index is being built) is asked again this much later. */
const BUILDING_RETRY_MS = 5000
/** _fetchApplicationCommandIndex: three attempts in all. */
const MAX_ATTEMPTS = 3

/** An index's `permissions` for the current user: their own, by role and by channel. */
export interface CommandPermissions {
    user?: boolean
    roles?: Record<string, boolean>
    channels?: Record<string, boolean>
}

export interface CommandChoice {
    name: string
    value: string | number
}

export interface CommandOption {
    type: CommandOptionTypeValue
    name: string
    description: string
    required?: boolean
    choices?: CommandChoice[]
    /** Sub-commands and groups: what they hold. */
    options?: CommandOption[]
    channel_types?: number[]
    min_value?: number
    max_value?: number
    min_length?: number
    max_length?: number
    autocomplete?: boolean
}

export interface IndexCommand {
    id: string
    application_id: string
    version: string
    type: number
    name: string
    description: string
    options?: CommandOption[]
    default_member_permissions?: string | null
    dm_permission?: boolean
    nsfw?: boolean
    contexts?: number[] | null
    integration_types?: number[]
    permissions?: CommandPermissions
    guild_id?: string
}

export interface IndexApplication {
    id: string
    name: string
    icon?: string | null
    bot_id?: string
    /** The bot's user, when the index carries it. */
    bot?: { id: string; avatar: string | null }
    permissions?: CommandPermissions
}

export interface CommandIndex {
    applications: IndexApplication[]
    application_commands: IndexCommand[]
    version?: string
}

/** Where an index comes from: a guild's, a private channel's, or the user's own apps. */
export type IndexTarget =
    | { type: 'guild'; guildId: string }
    | { type: 'channel'; channelId: string }
    | { type: 'user' }

export type IndexEntry =
    /** `done`: the fetch on its way, which later callers wait for too. */
    | { status: 'loading'; done: Promise<void> }
    | { status: 'failed' }
    | { status: 'ready'; index: CommandIndex }

interface CommandIndexState {
    /** By `indexKey`. */
    indexes: Record<string, IndexEntry>
}

export const indexKey = (target: IndexTarget): string =>
    target.type === 'guild'
        ? `guild:${target.guildId}`
        : target.type === 'channel'
          ? `channel:${target.channelId}`
          : 'user'

const indexPath = (target: IndexTarget): string =>
    target.type === 'guild'
        ? Endpoint.commandIndexGuild(target.guildId)
        : target.type === 'channel'
          ? Endpoint.commandIndexChannel(target.channelId)
          : Endpoint.commandIndexUser

declare module '../core/gateway/events' {
    interface GatewayEvents {
        GUILD_APPLICATION_COMMAND_INDEX_UPDATE: {
            guild_id: string
            version?: string
        }
    }
}

/**
 * ApplicationCommandIndexStore: the command indexes fetched this session. Not cached: the reference keeps them in
 * memory too. A guild's index is dropped when the gateway says it changed, so the next use fetches it again.
 */
export const commandIndexStore = defineStore('commandIndex', session => {
    const store = createStore<CommandIndexState>(() => ({ indexes: {} }))
    session.gateway.dispatch.on(
        'GUILD_APPLICATION_COMMAND_INDEX_UPDATE',
        ({ guild_id }) => {
            const key = indexKey({ type: 'guild', guildId: guild_id })
            store.setState(state => {
                const { [key]: _dropped, ...indexes } = state.indexes
                return { indexes }
            })
        },
    )
    return store
})

function setEntry(session: Session, key: string, entry: IndexEntry) {
    session.get(commandIndexStore).setState(state => ({
        indexes: { ...state.indexes, [key]: entry },
    }))
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * requestApplicationCommandIndex: fetches the target's index unless it is held. Resolves once it is held or failed,
 * also when another call's fetch is on its way. A failed one is asked for again on the next call.
 */
export function ensureCommandIndex(
    session: Session,
    target: IndexTarget,
): Promise<void> {
    const key = indexKey(target)
    const entry = session.get(commandIndexStore).getState().indexes[key]
    if (entry?.status === 'loading') return entry.done
    if (entry?.status === 'ready') return Promise.resolve()
    const done = fetchIndex(session, target, key)
    setEntry(session, key, { status: 'loading', done })
    return done
}

/** Fetches an index, again after a 202 (still being built). */
async function fetchIndex(
    session: Session,
    target: IndexTarget,
    key: string,
): Promise<void> {
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            const index = await session.rest.get<CommandIndex | null>(
                indexPath(target),
            )
            // A 202 has no index yet.
            if (index?.application_commands) {
                setEntry(session, key, { status: 'ready', index })
                return
            }
        } catch (error) {
            log.warn(`Index ${key} failed: ${String(error)}`)
            break
        }
        if (attempt < MAX_ATTEMPTS) await wait(BUILDING_RETRY_MS)
    }
    setEntry(session, key, { status: 'failed' })
}
