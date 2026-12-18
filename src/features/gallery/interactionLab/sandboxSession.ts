import { createMMKV } from 'react-native-mmkv'
import { createStore } from 'zustand/vanilla'
import { realDeviceProfile } from '../../../core/api/devices'
import { ClientIdentity } from '../../../core/api/identity'
import { ApiError, RestClient } from '../../../core/api/rest'
import { GatewaySocket } from '../../../core/gateway/socket'
import { logger } from '../../../core/log'
import type { StoreApi } from 'zustand/vanilla'
import type { RequestOptions } from '../../../core/api/rest'
import type { Session, StoreDefinition } from '../../../core/session'

const log = logger('InteractionLab')

/** The lab's own storage file, emptied as the lab opens and closes. No account's storage is touched. */
const SANDBOX_STORAGE_ID = 'gallery.interactionLab'
/** Its stand-in for READY's session id, which interactions carry. */
const SANDBOX_GATEWAY_SESSION = 'interaction-lab'
const NOT_FOUND = 404

/** A request to the lab's server: what the fake application answers. Undefined when it has no such route. */
export type SandboxRoute = (
    method: string,
    path: string,
    options: RequestOptions,
) => Promise<unknown> | undefined

/** A REST client whose every request is answered in JS: nothing goes to the network. */
class SandboxRest extends RestClient {
    constructor(private readonly route: SandboxRoute) {
        super({
            identity: new ClientIdentity(
                SANDBOX_STORAGE_ID,
                SANDBOX_STORAGE_ID,
                realDeviceProfile(),
                null,
            ),
            token: null,
            solveCaptcha: () => Promise.reject(new Error('No captcha here')),
        })
    }

    override async request<T>(
        method: string,
        path: string,
        options: RequestOptions = {},
    ): Promise<T> {
        const answer = this.route(method, path, options)
        if (answer) return (await answer) as T
        log.info(`${method} ${path}: not in the lab, refused`)
        throw new ApiError(NOT_FOUND, { message: 'Not in the interaction lab' })
    }
}

/** A gateway that never connects: the fake application emits its events on `dispatch`. */
class SandboxGateway extends GatewaySocket {
    constructor() {
        super(
            '',
            // Read only to identify, which a gateway that never connects does not.
            undefined as never,
            () => ({ guild_versions: {} }),
            () => undefined,
            slice => slice(),
        )
    }

    override get currentSessionId(): string | null {
        return SANDBOX_GATEWAY_SESSION
    }

    override connect(): void {}

    override send(): boolean {
        return false
    }
}

/** The public face of a Session, which the lab's stand-in fills in full. */
type SessionSurface = Pick<
    Session,
    | 'userId'
    | 'token'
    | 'rest'
    | 'gateway'
    | 'storage'
    | 'connection'
    | 'get'
    | 'view'
    | 'registerClientState'
    | 'afterFirstCommit'
    | 'saveCache'
    | 'dispose'
>

/**
 * A session of its own for the gallery's interaction lab. Its stores are fed by a gateway only the fake application
 * speaks on. The fake application answers its REST client. Nothing reaches the account.
 */
class SandboxSession implements SessionSurface {
    readonly token = ''
    readonly rest: RestClient
    readonly gateway: GatewaySocket = new SandboxGateway()
    readonly storage = createMMKV({ id: SANDBOX_STORAGE_ID })
    readonly connection = createStore<{ ready: boolean }>(() => ({
        ready: true,
    }))
    private readonly stores = new Map<StoreDefinition<unknown>, unknown>()

    constructor(
        readonly userId: string,
        route: SandboxRoute,
        private readonly onDispose: () => void,
    ) {
        this.rest = new SandboxRest(route)
        // A draft saved after the last lab's clear, as the composer unmounts after the session's owner.
        this.storage.clearAll()
    }

    get<T>(definition: StoreDefinition<T>): T {
        let store = this.stores.get(definition) as T | undefined
        if (store === undefined) {
            store = definition.create(this as unknown as Session)
            this.stores.set(definition, store)
        }
        return store
    }

    // No gateway slices to batch: every change is heard at once.
    view<State>(definition: StoreDefinition<StoreApi<State>>) {
        return this.get(definition)
    }

    registerClientState(): void {}
    afterFirstCommit(): void {}
    saveCache(): void {}

    dispose(): void {
        this.onDispose()
        this.gateway.dispatch.clear()
        this.gateway.events.clear()
        this.stores.clear()
        this.storage.clearAll()
    }
}

/**
 * Builds the lab's session, for the user `userId` of its fake server. Dispose it when the lab closes, which calls
 * `onDispose`.
 */
export const createSandboxSession = (
    userId: string,
    route: SandboxRoute,
    onDispose: () => void,
): Session => new SandboxSession(userId, route, onDispose) as unknown as Session
