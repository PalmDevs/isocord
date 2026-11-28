import { AppState } from 'react-native'
import { gateway } from '../../native/IsocordConstants'
import nativeGateway from '../../native/IsocordGateway'
import {
    API_VERSION,
    DEFAULT_GATEWAY_URL,
    GATEWAY_CAPABILITIES,
    WEBSOCKET_ORIGIN,
} from '../constants'
import { Emitter } from '../events'
import { logger } from '../log'
import { isRecording, recordSpan } from '../trace'
import { CloseCode, Opcode } from './opcodes'
import { buildQosToken } from './qos'
import type { ClientIdentity } from '../api/identity'
import type { GatewayEvents, RawDispatch, ReadyStartPayload } from './events'

export type ConnectionState =
    | 'disconnected'
    | 'connecting'
    | 'identifying'
    | 'resuming'
    | 'connected'

/**
 * What the client already holds, sent with IDENTIFY so the server can leave it out of READY.
 * A plain `{ guild_versions: {} }` asks for everything.
 */
export interface ClientState {
    /** Newest entity version held, by guild id. */
    guild_versions: Record<string, number>
    /** Highest last message id across the guild channels held. */
    highest_last_message_id?: string
    read_state_version?: number
    user_guild_settings_version?: number
    /** READY's `api_code_version` from the session the cache came from. */
    api_code_version?: number
}

/**
 * A dispatch frame, discriminated by its event name. Trusted: the server sends the payload its name
 * promises. Events without a `GatewayEvents` entry arrive too, for the `raw` listeners.
 */
type DispatchFrame = {
    [K in keyof GatewayEvents]: {
        op: typeof Opcode.DISPATCH
        s: number
        t: K
        d: GatewayEvents[K]
    }
}[keyof GatewayEvents]

interface QueuedEvent {
    kind: string
    payload: string
}

interface SocketEvents {
    state: ConnectionState
    /** The token was rejected. The socket stops reconnecting. */
    authenticationFailed: undefined
    raw: RawDispatch
}

/** Time budget checked after each frame. */
const DISPATCH_BUDGET_MS = 8
/** DispatcherWorkScheduler._queueIdleCallback: a timer gives rendering and input a turn. */
const DISPATCH_YIELD_MS = 1

/** The reference's GatewaySocket logger. Payload sizes, timings and codes only, never contents. */
const log = logger('GatewaySocket')

/** Logs READY's uncompressed size and guild sync breakdown. */
function logReadyStart(ready: ReadyStartPayload, bytes: number): void {
    const stats = ready.guild_stats
    if (!stats) return
    const size = bytes || 0
    log.info(
        `READY payload: ${size} bytes (${Math.round(size / 1024)} KB), ` +
            `guilds full ${stats.full}, ` +
            `partial ${stats.partial}, unavailable ${stats.unavailable}`,
    )
}

/**
 * RequestGatewaySocket `describeConnectionReasons`: in the foreground the app container holds the socket
 * open ("AppContainer:" + its app entry key); in the background nothing does.
 */
const connectionReasons = () =>
    AppState.currentState === 'active' ? 'AppContainer:main' : 'NO_REASONS'

/**
 * One gateway connection for one account, backed by a keyed native [GatewayInstance] for
 * zstd-stream decompression, heartbeats, resume, backoff and off-thread READY chunking.
 */
export class GatewaySocket {
    /** Typed dispatch events (`MESSAGE_CREATE`, ...). */
    readonly dispatch = new Emitter<GatewayEvents>()
    /** Connection lifecycle and untyped dispatches. */
    readonly events = new Emitter<SocketEvents>()

    state: ConnectionState = gateway.stateDisconnected as ConnectionState

    private nativeId: number | null = null
    private offNative: (() => void) | null = null
    private sessionId: string | null = null
    private appState: { remove(): void } | null = null
    private closed = true
    /** Received native events waiting for the drain so large bursts yield to the renderer. */
    private queue: QueuedEvent[] = []
    /** Index of the next event to handle. Avoids `shift()`, which copies the queue. */
    private head = 0
    private draining = false
    private drainTimer: ReturnType<typeof setTimeout> | null = null
    private drainImmediate: ReturnType<typeof setImmediate> | null = null
    /** Native code accepted fast-connect IDENTIFY (`prepareIdentify`), so JS skips fallback. */
    private preIdentified = false
    /** True only before the initial connect attempt fails, pauses, or enters reconnect backoff. */
    private fastConnectAllowed = true
    /** In the background with `pauseInBackground` on: closed, the session kept to resume. */
    private paused = false
    /** Uncompressed byte length reported by native right before ISOCORD_READY_START. */
    private lastReadyBytes = 0
    /**
     * Close the socket in the background, keeping the session to resume when the app returns. Set while system
     * notifications are on, as their own session (GatewayService.kt) takes over then, so only one connection is open.
     */
    pauseInBackground = false
    /** In a voice call, which Discord drops once its session's socket is closed for long. */
    private inCall = false

    /** `getClientState` is asked for the cache state at every IDENTIFY, so it always describes the stores as they are then. */
    constructor(
        private readonly token: string,
        private readonly identity: ClientIdentity,
        private readonly getClientState: () => ClientState,
        /** READY's last `qos_token` for this account (DerivedQosDataStore). */
        private readonly getDerivedQos: () => string | undefined,
        /** Runs one drain slice. GatewaySocketDispatcher `dispatchMultiple` batches store changes here. */
        private readonly runSlice: (slice: () => void) => void,
    ) {}

    /** Whether a voice call holds this socket open (`setInCall`). */
    get holdsCall(): boolean {
        return this.inCall
    }

    /** READY's session id (AuthenticationStore.getSessionId), sent with interactions. Null before READY. */
    get currentSessionId(): string | null {
        return this.sessionId
    }

    connect(): void {
        this.closed = false
        this.paused = false
        this.preIdentified = false
        this.fastConnectAllowed = true
        this.queue = []
        this.head = 0
        if (this.nativeId === null) {
            const id = nativeGateway.create()
            this.nativeId = id
            this.offNative = nativeGateway.onGatewayEvent(
                (eventId, kind, payload) => {
                    if (eventId === id) this.onNativeEvent(kind, payload)
                },
            )
        }
        this.appState ??= AppState.addEventListener('change', state => {
            if (this.nativeId !== null)
                nativeGateway.setActive(this.nativeId, state === 'active')
            if (state === 'active') this.becameActive()
            else if (state === 'background') this.becameInactive()
        })
        nativeGateway.connect(
            this.nativeId,
            DEFAULT_GATEWAY_URL,
            this.token,
            AppState.currentState === 'active',
        )
    }

    /** Closes for good and ends the session on Discord's side. */
    close(): void {
        this.closed = true
        this.cancelDrainTimer()
        this.appState?.remove()
        this.appState = null
        this.offNative?.()
        this.offNative = null
        const id = this.nativeId
        this.nativeId = null
        if (id !== null) {
            nativeGateway.close(id, CloseCode.NORMAL)
            nativeGateway.destroy(id)
        }
        this.queue = []
        this.head = 0
        this.sessionId = null
        this.setState(gateway.stateDisconnected as ConnectionState)
    }

    /** Keeps the socket open in the background during a call. VoiceCallService and a headless task keep JS running. */
    setInCall(inCall: boolean): void {
        this.inCall = inCall
        if (!inCall && AppState.currentState === 'background')
            this.becameInactive()
    }

    /** Returns false when the socket is not open and the payload was dropped. */
    send(op: number, d: unknown): boolean {
        if (this.nativeId === null || this.closed) return false
        return nativeGateway.send(this.nativeId, JSON.stringify({ op, d }))
    }

    /**
     * Hands this socket's IDENTIFY to native code, which sends it on HELLO (fast_connect `identifyWebSocket`).
     * Only before the first HELLO of a new session. RESUME and reconnects stay in JS/native.
     */
    prepareIdentify(): void {
        if (
            !this.fastConnectAllowed ||
            this.preIdentified ||
            this.sessionId ||
            this.nativeId === null ||
            this.closed ||
            (this.state !== gateway.stateConnecting &&
                this.state !== gateway.stateDisconnected)
        )
            return
        this.fastConnectAllowed = false
        this.preIdentified = nativeGateway.prepareIdentify(
            this.nativeId,
            JSON.stringify({
                op: Opcode.IDENTIFY,
                d: this.identifyPayload(true),
            }),
        )
        log.info(`IDENTIFY prepared for native code: ${this.preIdentified}`)
    }

    /** Checks the socket after a network change via native state machine (only probes when connected). */
    networkChanged(): void {
        if (this.closed || this.paused || this.nativeId === null) return
        nativeGateway.networkChanged(this.nativeId)
    }

    private onNativeEvent(kind: string, payload: string): void {
        if (this.closed) return
        if (kind === gateway.eventHello) {
            const waited = Number(payload) || 0
            log.info(`HELLO handled ${waited} ms after opening`)
            if (isRecording())
                recordSpan({
                    name: 'gateway:hello handled',
                    start: performance.now() - waited,
                    duration: waited,
                    thread: 'js',
                })
            return
        }
        if (kind === gateway.eventReadyBytes) {
            this.lastReadyBytes = Number(payload) || 0
            return
        }
        if (kind === gateway.eventClosed) {
            this.fastConnectAllowed = false
            log.warn(`Closed: ${payload}`)
            return
        }
        if (kind === gateway.eventReconnecting) {
            this.fastConnectAllowed = false
            log.info(`Reconnecting in ${payload} ms`)
            return
        }
        // State transitions, identify prompts, and dispatches share one FIFO queue so causal ordering holds.
        this.queue.push({ kind, payload })
        this.scheduleDrain()
    }

    private scheduleDrain(): void {
        if (this.draining) return
        this.draining = true
        if (AppState.currentState === 'background')
            this.drainImmediate = setImmediate(this.drain)
        else this.drainTimer = setTimeout(this.drain, DISPATCH_YIELD_MS)
    }

    private cancelDrainTimer(): void {
        if (this.drainTimer !== null) {
            clearTimeout(this.drainTimer)
            this.drainTimer = null
        }
        if (this.drainImmediate !== null) {
            clearImmediate(this.drainImmediate)
            this.drainImmediate = null
        }
        this.draining = false
    }

    /** Handles queued events in order. Yields after the slice reaches [DISPATCH_BUDGET_MS]. */
    private drain = (): void => {
        this.drainTimer = null
        this.drainImmediate = null
        if (this.closed) {
            this.draining = false
            return
        }
        const started = performance.now()
        try {
            this.runSlice(() => {
                while (this.head < this.queue.length) {
                    const item = this.queue[this.head] as QueuedEvent
                    this.queue[this.head++] = { kind: '', payload: '' }
                    this.handleQueued(item)
                    if (performance.now() - started >= DISPATCH_BUDGET_MS) break
                }
            })
        } finally {
            this.draining = false
            if (!this.closed && this.head < this.queue.length)
                this.scheduleDrain()
            else {
                this.queue = []
                this.head = 0
            }
        }
    }

    private handleQueued(item: QueuedEvent): void {
        if (item.kind === gateway.eventState) {
            if (item.payload !== gateway.stateConnecting) {
                this.preIdentified = false
                this.fastConnectAllowed = false
            }
            if (this.paused && item.payload !== gateway.stateDisconnected)
                return
            this.setState(item.payload as ConnectionState)
            return
        }
        if (item.kind === gateway.eventSessionCleared) {
            this.sessionId = null
            return
        }
        if (item.kind === gateway.eventAuthFailed) {
            log.error('Token rejected, logging out')
            this.close()
            this.events.emit('authenticationFailed', undefined)
            return
        }
        if (item.kind === gateway.eventNeedIdentify) {
            this.sessionId = null
            if (this.preIdentified || this.nativeId === null || this.closed)
                return
            this.setState(gateway.stateIdentifying as ConnectionState)
            nativeGateway.sendIdentify(
                this.nativeId,
                JSON.stringify({
                    op: Opcode.IDENTIFY,
                    d: this.identifyPayload(false),
                }),
            )
            return
        }
        if (item.kind === gateway.eventDispatch) {
            this.handleDispatchText(item.payload)
        }
    }

    private handleDispatchText(text: string): void {
        const t0 = performance.now()
        const frame: DispatchFrame = JSON.parse(text)
        const t1 = performance.now()
        if (frame.t === 'READY' || frame.t === 'ISOCORD_READY_START') {
            this.sessionId = frame.d.session_id
        }
        if (frame.t === 'ISOCORD_READY_START') {
            logReadyStart(frame.d, this.lastReadyBytes)
        }
        this.dispatch.emit(frame.t, frame.d)
        this.events.emit('raw', { type: frame.t, data: frame.d })
        const t2 = performance.now()
        if (text.length > 100_000) {
            const ms = (value: number) => Math.round(value)
            log.info(
                `${frame.t}: ${ms(text.length / 1024)} KB, ` +
                    `parse ${ms(t1 - t0)} ms, handlers ${ms(t2 - t1)} ms`,
            )
        }
    }

    private setState(state: ConnectionState): void {
        if (this.state === state) return
        this.state = state
        log.info(`State: ${state}`)
        this.events.emit('state', state)
    }

    /** Returns IDENTIFY's `d`, with `client_state` as the stores are now. */
    private identifyPayload(isFastConnect: boolean) {
        const clientState = this.getClientState()
        log.debug(
            `client_state: ${Object.keys(clientState.guild_versions).length} guild versions, ` +
                `read_state ${clientState.read_state_version !== undefined}, ` +
                `highest_last_message_id ${clientState.highest_last_message_id !== undefined}, ` +
                `user_guild_settings ${clientState.user_guild_settings_version !== undefined}, ` +
                `api_code_version ${clientState.api_code_version ?? 'none'}`,
        )
        const active = AppState.currentState === 'active'
        return {
            token: this.token,
            capabilities: GATEWAY_CAPABILITIES,
            properties: {
                ...this.identity.superProperties(),
                is_fast_connect: isFastConnect,
                gateway_connect_reasons: connectionReasons(),
            },
            presence: {
                status: 'unknown',
                since: 0,
                activities: [],
                afk: false,
            },
            compress: false,
            client_state: clientState,
            qos_token: buildQosToken(this.getDerivedQos(), active),
        }
    }

    /** Handles the app returning to the foreground. */
    private becameActive(): void {
        if (this.closed || this.nativeId === null) return
        if (this.paused) {
            this.paused = false
            nativeGateway.resumeFromPause(this.nativeId)
            return
        }
        this.networkChanged()
    }

    /** Pauses for the background session, which resumes its own session when told the app has left (AppVisibility). */
    private becameInactive(): void {
        if (this.closed || this.paused || this.nativeId === null) return
        if (!this.pauseInBackground || this.inCall) {
            this.cancelDrainTimer()
            if (this.head < this.queue.length) this.scheduleDrain()
            return
        }
        this.paused = true
        this.fastConnectAllowed = false
        nativeGateway.pause(this.nativeId, CloseCode.RESUMABLE)
        this.setState(gateway.stateDisconnected as ConnectionState)
    }
}

export { API_VERSION, WEBSOCKET_ORIGIN }
