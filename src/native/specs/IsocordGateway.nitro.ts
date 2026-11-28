import type { HybridObject } from 'react-native-nitro-modules'

/** Multi-instance native gateway transport with zstd decompression and READY chunking (HybridIsocordGateway.kt). */
export interface IsocordGateway extends HybridObject<{ android: 'kotlin' }> {
    /** Allocates a native gateway instance and returns its handle id. */
    create(): number
    /** Closes and removes a native gateway instance. */
    destroy(id: number): void
    /** Opens the gateway connection and owns heartbeats, resume and backoff on a native thread. */
    connect(id: number, url: string, token: string, active: boolean): void
    /** Closes the socket resumably while keeping session state for [resumeFromPause]. */
    pause(id: number, closeCode: number): void
    /** Reopens a paused gateway connection using its saved session state. */
    resumeFromPause(id: number): void
    /** Permanently closes the gateway and clears its session state. */
    close(id: number, closeCode: number): void
    /** Sends a JSON frame over the active socket. Returns false when no socket is open. */
    send(id: number, payload: string): boolean
    /** Queues an IDENTIFY payload for fast-connect on HELLO, or sends it immediately if HELLO already arrived. */
    prepareIdentify(id: number, payload: string): boolean
    /** Sends a fallback IDENTIFY payload after native requested one (`needIdentify`). */
    sendIdentify(id: number, payload: string): void
    /** Updates whether the app is foregrounded for native QoS heartbeats. */
    setActive(id: number, active: boolean): void
    /** Triggers immediate reconnect or expedited heartbeat check (when connected) after a network change. */
    networkChanged(id: number): void
    /** Registers a listener for native gateway events keyed by instance `id`. Returns the unsubscribe function. */
    onGatewayEvent(
        listener: (id: number, kind: string, payload: string) => void,
    ): () => void
}
