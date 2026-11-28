/**
 * Gateway dispatch payloads by event name. Features add the events they
 * handle through declaration merging:
 *
 *   declare module '../../core/gateway/events' {
 *     interface GatewayEvents { MESSAGE_CREATE: Message }
 *   }
 */
export interface GatewayEvents {
    // Discord gateway dispatches.
    READY: ReadyPayload
    RESUMED: unknown

    // Internal chunked READY / READY_SUPPLEMENTAL dispatches synthesized by native ReadyChunker.
    ISOCORD_READY_START: ReadyStartPayload
    ISOCORD_READY_GUILD_BATCH: Pick<ReadyPayload, 'guilds' | 'merged_members'>
    ISOCORD_READY_PRIVATE_CHANNELS_BATCH: Pick<ReadyPayload, 'private_channels'>
    ISOCORD_READY_USERS_BATCH: Pick<ReadyPayload, 'users'>
    ISOCORD_READY_COMPLETE: Record<string, never>
    ISOCORD_READY_SUPPLEMENTAL_START: Record<string, never>
    ISOCORD_READY_SUPPLEMENTAL_COMPLETE: Record<string, never>
}

export interface ReadyPayload {
    session_id: string
    resume_gateway_url: string
    /** Base64 DerivedQosData, echoed back inside IDENTIFY's `qos_token`. */
    qos_token?: string | null
    /** Echoed back in IDENTIFY's `client_state` (NonGuildVersions). */
    api_code_version?: number
    user: {
        id: string
        username: string
        global_name: string | null
        avatar: string | null
        discriminator: string
        /** Nitro tier. */
        premium_type?: number
    }
}

export type ReadyStartPayload = Omit<
    ReadyPayload,
    'guilds' | 'merged_members' | 'private_channels' | 'users'
> & {
    guild_ids?: string[]
    guild_stats?: { full: number; partial: number; unavailable: number }
}

/** Every dispatch, typed or not. Used by plugins and debugging tools. */
export interface RawDispatch {
    type: string
    data: unknown
}
