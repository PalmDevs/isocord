/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { GatewayEvents } from '../core/gateway/events'
import type { ConnectionState } from '../core/gateway/socket'
import type { Session, StoreDefinition } from '../core/session'

await stubNativeModules()
const { Emitter } = await import('../core/events')
const { Opcode } = await import('../core/gateway/opcodes')
const { memberListStore, prefetchMemberList, subscribeToGuild } = await import(
    './memberList'
)
const { channelsStore } = await import('./channels/channels')

const GUILD = '10'
const CHANNEL = '20'

function setup() {
    const dispatch = new Emitter<GatewayEvents>()
    const events = new Emitter<{ state: ConnectionState }>()
    const sent: unknown[] = []
    const gateway = {
        state: 'connected' as ConnectionState,
        dispatch,
        events,
        send(op: number, data: { subscriptions: Record<string, unknown> }) {
            if (op === Opcode.GUILD_SUBSCRIPTIONS_BULK)
                sent.push(data.subscriptions)
            return true
        },
    }
    const channels = {
        getState: () => ({
            channels: { [CHANNEL]: { id: CHANNEL, guild_id: GUILD, type: 0 } },
        }),
    }
    const session = {
        gateway,
        get: (definition: StoreDefinition<unknown>) =>
            definition === channelsStore ? channels : undefined,
    } as unknown as Session
    const store = memberListStore.create(session)
    /** The server's state, in the order GatewayInstance announces it. */
    const state = (next: ConnectionState) => {
        gateway.state = next
        events.emit('state', next)
    }
    return { session, dispatch, sent, state, store }
}

/** One turn of the timers: the socket's drain yields for at least as long between two slices. */
const turn = () => Bun.sleep(5)

const WHOLE = {
    [GUILD]: {
        typing: true,
        activities: true,
        threads: true,
        channels: { [CHANNEL]: [[0, 99]] },
    },
}

/** A chat that was open before the connection went away. */
async function openChat({ session, sent }: ReturnType<typeof setup>) {
    subscribeToGuild(session, GUILD)
    prefetchMemberList(session, CHANNEL)
    await turn()
    expect(sent).toEqual([WHOLE])
    sent.length = 0
}

const readyEvents = [
    ['ISOCORD_READY_START', 'ISOCORD_READY_COMPLETE'],
    ['READY'],
] as const

for (const [first, ...rest] of readyEvents)
    for (const yields of [false, true])
        test(`a new session is asked for the lists once (${first}, yields: ${yields})`, async () => {
            const chat = setup()
            await openChat(chat)
            chat.state('identifying')
            chat.dispatch.emit(first, {} as never)
            for (const type of rest) chat.dispatch.emit(type, {} as never)
            // READY took a whole slice to handle, so the state is told in a later one.
            if (yields) await turn()
            chat.state('connected')
            await turn()
            expect(chat.sent).toEqual([WHOLE])
        })

test('a resumed session is asked for the lists once', async () => {
    const chat = setup()
    await openChat(chat)
    chat.state('resuming')
    chat.state('connected')
    chat.dispatch.emit('RESUMED', {} as never)
    await turn()
    expect(chat.sent).toEqual([WHOLE])
})

test('what is asked for while the connection is down is sent once it is up', async () => {
    const chat = setup()
    chat.state('connecting')
    subscribeToGuild(chat.session, GUILD)
    prefetchMemberList(chat.session, CHANNEL)
    await turn()
    expect(chat.sent).toEqual([])
    chat.state('connected')
    await turn()
    expect(chat.sent).toEqual([WHOLE])
})
