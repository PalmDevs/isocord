/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { stubNativeModules } from '../chat/rows/nativeStubs'
import type { GatewayEvents } from '../../core/gateway/events'
import type { ConnectionState } from '../../core/gateway/socket'
import type { Session, StoreDefinition } from '../../core/session'

await stubNativeModules()
const { Emitter } = await import('../../core/events')
const { Opcode } = await import('../../core/gateway/opcodes')
const { leave, sendVoiceState } = await import('./actions')
const { registerGatewayHandlers } = await import('./gatewayEvents')
const { rtcStore } = await import('./rtc')

const GUILD = '10'
const CHANNEL = '20'

type GatewayStateEvent = { state: ConnectionState }

function setup(initialState: ConnectionState = 'connected') {
    const stores = new Map<StoreDefinition<unknown>, unknown>()
    const dispatch = new Emitter<GatewayEvents>()
    const events = new Emitter<GatewayStateEvent>()
    const sent: Array<{ op: number; data: unknown }> = []
    const gateway = {
        state: initialState as ConnectionState,
        currentSessionId: 'sid-1',
        dispatch,
        events,
        sendReturns: true,
        send(op: number, data: unknown) {
            if (!gateway.sendReturns) return false
            sent.push({ op, data })
            return true
        },
        setInCall() {},
    }
    // Per-account storage: rtcStore reads the saved mute and deafen from it.
    const saved = new Map<string, string>()
    const session = {
        userId: '1',
        gateway,
        storage: {
            getString: (key: string) => saved.get(key),
            set: (key: string, value: string) => void saved.set(key, value),
        },
        get<T>(def: StoreDefinition<T>): T {
            let store = stores.get(def) as T | undefined
            if (!store) {
                store = def.create(session as unknown as Session)
                stores.set(def, store)
            }
            return store
        },
    } as unknown as Session

    const setGatewayState = (state: ConnectionState) => {
        gateway.state = state
        events.emit('state', state)
    }

    const cleanup = registerGatewayHandlers(session)
    return {
        session,
        gateway,
        dispatch,
        sent,
        setGatewayState,
        cleanup,
    }
}

describe('voice gatewayEvents', () => {
    test('flushes queued op 4 when gateway transitions to connected and does not duplicate on RESUMED', () => {
        const { session, dispatch, sent, setGatewayState, cleanup } =
            setup('resuming')
        const rtc = session.get(rtcStore)
        rtc.setState({
            guildId: GUILD,
            channelId: CHANNEL,
            connection: 'joining',
        })

        expect(sendVoiceState(session, GUILD, CHANNEL)).toBe(false)
        expect(sent).toHaveLength(0)

        setGatewayState('connected')
        expect(sent).toHaveLength(1)
        expect(sent[0]?.op).toBe(Opcode.VOICE_STATE_UPDATE)

        dispatch.emit('RESUMED', undefined as never)
        expect(sent).toHaveLength(1)

        leave(session, false)
        cleanup()
    })

    test('flushes rejoinAfterReady op 4 when READY completes and transitions to connected', () => {
        const { session, dispatch, sent, setGatewayState, cleanup } =
            setup('identifying')
        const rtc = session.get(rtcStore)
        rtc.setState({
            guildId: GUILD,
            channelId: CHANNEL,
            connection: 'connected',
            voiceSessionId: 'old-sid',
        })

        dispatch.emit('ISOCORD_READY_COMPLETE', undefined as never)
        expect(sent).toHaveLength(0)

        setGatewayState('connected')
        expect(sent).toHaveLength(1)
        expect(sent[0]?.op).toBe(Opcode.VOICE_STATE_UPDATE)

        leave(session, false)
        cleanup()
    })

    test('does not send op 4 on connected or RESUMED when nothing is pending', () => {
        const { session, dispatch, sent, setGatewayState, cleanup } =
            setup('connected')
        const rtc = session.get(rtcStore)
        rtc.setState({
            guildId: GUILD,
            channelId: CHANNEL,
            connection: 'connected',
            voiceSessionId: 'sid-1',
        })

        setGatewayState('disconnected')
        setGatewayState('resuming')
        setGatewayState('connected')
        dispatch.emit('RESUMED', undefined as never)
        expect(sent).toHaveLength(0)

        leave(session, false)
        cleanup()
    })
})
