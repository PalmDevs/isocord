/// <reference types="bun" />
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import { stubNativeModules } from '../../features/chat/rows/nativeStubs'
import { Opcode } from './opcodes'
import type { GatewaySocket as Socket } from './socket'

await stubNativeModules()

const GATEWAY_CONSTANTS = {
    minBackoffMs: 1_000,
    maxBackoffMs: 60_000,
    qosVersion: 31,
    eventState: 'state',
    eventDispatch: 'dispatch',
    eventAuthFailed: 'authFailed',
    eventNeedIdentify: 'needIdentify',
    eventSessionCleared: 'sessionCleared',
    eventReadyBytes: 'readyBytes',
    eventHello: 'hello',
    eventReconnecting: 'reconnecting',
    eventClosed: 'closed',
    stateDisconnected: 'disconnected',
    stateConnecting: 'connecting',
    stateIdentifying: 'identifying',
    stateResuming: 'resuming',
    stateConnected: 'connected',
}

mock.module('../../native/IsocordConstants', () => ({
    gateway: GATEWAY_CONSTANTS,
    discord: {
        apiVersion: 9,
        apiBase: 'https://discord.com/api/v9',
        gatewayUrl: 'wss://gateway.discord.gg',
        websocketOrigin: 'https://discord.com',
        cdnBase: 'https://cdn.discordapp.com',
        webUrl: 'https://discord.com',
    },
    clientVersionCode: 1,
    clientVersionName: '1.0',
}))

/** Recorded calls to the fake native gateway bridge. */
const prepared: Array<{ id: number; payload: string }> = []
const sent: Array<{ id: number; payload: string }> = []
const identified: Array<{ id: number; payload: string }> = []
let nextId = 1
let nativeTakes = true
let listener: ((id: number, kind: string, payload: string) => void) | null =
    null
let activeId = 0

mock.module('../../native/IsocordGateway', () => ({
    default: {
        create: () => {
            activeId = nextId++
            return activeId
        },
        destroy: () => {},
        connect: () => {
            listener?.(activeId, 'state', 'connecting')
        },
        pause: () => {},
        resumeFromPause: () => {},
        close: () => {},
        send: (id: number, payload: string) => {
            sent.push({ id, payload })
            return true
        },
        prepareIdentify: (id: number, payload: string) => {
            prepared.push({ id, payload })
            return nativeTakes
        },
        sendIdentify: (id: number, payload: string) => {
            identified.push({ id, payload })
        },
        setActive: () => {},
        networkChanged: () => {},
        onGatewayEvent: (
            fn: (id: number, kind: string, payload: string) => void,
        ) => {
            listener = fn
            return () => {
                if (listener === fn) listener = null
            }
        },
    },
}))

const { GatewaySocket } = await import('./socket')

const drained = () => Bun.sleep(15)
const parsed = (items: Array<{ payload: string }>) =>
    items.map(item => JSON.parse(item.payload))

let socket: Socket

beforeEach(() => {
    prepared.length = 0
    sent.length = 0
    identified.length = 0
    nativeTakes = true
    socket = new GatewaySocket(
        'token',
        { superProperties: () => ({}) } as never,
        () => ({ guild_versions: { '1': 5 } }),
        () => undefined,
        slice => slice(),
    )
    socket.connect()
})

afterEach(() => socket.close())

describe('native gateway bridge', () => {
    test('fast-connect IDENTIFY is handed to native once while connecting', async () => {
        await drained()
        socket.prepareIdentify()
        socket.prepareIdentify()
        expect(prepared).toHaveLength(1)
        expect(prepared[0]?.id).toBe(activeId)
        const identify = JSON.parse(prepared[0]?.payload ?? '')
        expect(identify.op).toBe(Opcode.IDENTIFY)
        expect(identify.d.properties.is_fast_connect).toBe(true)
        expect(identify.d.client_state).toEqual({ guild_versions: { '1': 5 } })

        listener?.(activeId, 'state', 'identifying')
        await drained()
        expect(identified).toHaveLength(0)
        expect(socket.state).toBe('identifying')
    })

    test('falls back to sendIdentify when native prompts needIdentify', async () => {
        nativeTakes = false
        await drained()
        socket.prepareIdentify()
        listener?.(activeId, 'needIdentify', '')
        await drained()
        expect(identified).toHaveLength(1)
        const payload = parsed(identified)[0]
        expect(payload.op).toBe(Opcode.IDENTIFY)
        expect(payload.d.properties.is_fast_connect).toBe(false)
    })

    test('needIdentify is ignored if prepareIdentify already succeeded', async () => {
        await drained()
        socket.prepareIdentify()
        listener?.(activeId, 'needIdentify', '')
        await drained()
        expect(identified).toHaveLength(0)
    })

    test('records sessionId on ISOCORD_READY_START and dispatches chunked READY events in order', async () => {
        const seen: string[] = []
        socket.dispatch.on('ISOCORD_READY_START', () =>
            seen.push('ISOCORD_READY_START'),
        )
        socket.dispatch.on('ISOCORD_READY_GUILD_BATCH', () =>
            seen.push('ISOCORD_READY_GUILD_BATCH'),
        )
        socket.dispatch.on('ISOCORD_READY_COMPLETE', () =>
            seen.push('ISOCORD_READY_COMPLETE'),
        )

        listener?.(activeId, 'readyBytes', '2048')
        listener?.(
            activeId,
            'dispatch',
            JSON.stringify({
                op: 0,
                s: 1,
                t: 'ISOCORD_READY_START',
                d: {
                    session_id: 'sid-1',
                    resume_gateway_url: 'wss://resume',
                    user: {
                        id: 'u1',
                        username: 'me',
                        global_name: null,
                        avatar: null,
                        discriminator: '0',
                    },
                    guild_ids: ['g1'],
                    guild_stats: { full: 1, partial: 0, unavailable: 0 },
                },
            }),
        )
        listener?.(
            activeId,
            'dispatch',
            JSON.stringify({
                op: 0,
                s: 1,
                t: 'ISOCORD_READY_GUILD_BATCH',
                d: { guilds: [{ id: 'g1' }] },
            }),
        )
        listener?.(
            activeId,
            'dispatch',
            JSON.stringify({ op: 0, s: 1, t: 'ISOCORD_READY_COMPLETE', d: {} }),
        )
        listener?.(activeId, 'state', 'connected')

        await drained()
        expect(socket.currentSessionId).toBe('sid-1')
        expect(socket.state).toBe('connected')
        expect(seen).toEqual([
            'ISOCORD_READY_START',
            'ISOCORD_READY_GUILD_BATCH',
            'ISOCORD_READY_COMPLETE',
        ])
    })

    test('re-identifies after sessionCleared and needIdentify following a failed resume', async () => {
        await drained()
        listener?.(
            activeId,
            'dispatch',
            JSON.stringify({
                op: 0,
                s: 1,
                t: 'ISOCORD_READY_START',
                d: {
                    session_id: 'sid-1',
                    resume_gateway_url: 'wss://resume',
                    user: {
                        id: 'u1',
                        username: 'me',
                        global_name: null,
                        avatar: null,
                        discriminator: '0',
                    },
                    guild_ids: [],
                },
            }),
        )
        await drained()
        expect(socket.currentSessionId).toBe('sid-1')

        // Simulate native INVALID_SESSION(false) clearing the session and requesting a fresh IDENTIFY.
        listener?.(activeId, 'sessionCleared', '')
        listener?.(activeId, 'state', 'connecting')
        listener?.(activeId, 'needIdentify', '')
        await drained()

        expect(socket.currentSessionId).toBeNull()
        expect(identified).toHaveLength(1)
        expect(parsed(identified)[0].op).toBe(Opcode.IDENTIFY)
    })

    test('skips prepareIdentify after an initial failure so reconnect identifies cleanly', async () => {
        // Initial socket closes before afterFirstCommit calls prepareIdentify.
        listener?.(activeId, 'state', 'disconnected')
        listener?.(activeId, 'reconnecting', '1000')
        await drained()

        socket.prepareIdentify()
        expect(prepared).toHaveLength(0)

        listener?.(activeId, 'state', 'connecting')
        listener?.(activeId, 'needIdentify', '')
        await drained()
        expect(identified).toHaveLength(1)
        expect(parsed(identified)[0].op).toBe(Opcode.IDENTIFY)
    })
})
