/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { GatewayEvents } from '../core/gateway/events'
import type { Session, StoreDefinition } from '../core/session'

// A message from a blocked or ignored author leaves the channel read: no newer message, no mention.

await stubNativeModules()
const { Emitter } = await import('../core/events')
const { RelationshipType } = await import('../core/discord/relationships')
const { readStatesStore } = await import('./readStates')

const ME = '1'
const AUTHOR = '2'
const DM = '30'
const OLDER = '100'
const NEWER = '101'

/** Returns the read states on a session whose stores are the real ones, created once each like Session.get. */
function setup() {
    const dispatch = new Emitter<GatewayEvents>()
    const stores = new Map<StoreDefinition<unknown>, unknown>()
    const session = {
        userId: ME,
        gateway: { dispatch },
        registerClientState: () => {},
        get: (definition: StoreDefinition<unknown>) => {
            if (!stores.has(definition))
                stores.set(definition, definition.create(session))
            return stores.get(definition)
        },
    } as unknown as Session
    const store = session.get(readStatesStore)
    const emit = (event: string, payload: unknown) =>
        (dispatch.emit as (event: string, payload: unknown) => void)(
            event,
            payload,
        )
    const message = (id: string) =>
        emit('MESSAGE_CREATE', {
            id,
            channel_id: DM,
            author: { id: AUTHOR },
            type: 0,
            content: '',
            mentions: [],
            mention_roles: [],
            mention_everyone: false,
        })
    const relationship = (type: number, ignored: boolean) =>
        emit('RELATIONSHIP_ADD', { id: AUTHOR, type, user_ignored: ignored })
    return { store, message, relationship }
}

describe('read states and hidden authors', () => {
    test("a stranger's direct message marks the channel unread with a mention", () => {
        const { store, message } = setup()
        message(NEWER)
        expect(store.getState().lastMessageIds[DM]).toBe(NEWER)
        expect(store.getState().mentions[DM]).toBe(1)
    })

    test("an ignored author's message changes nothing", () => {
        const { store, message, relationship } = setup()
        message(OLDER)
        relationship(RelationshipType.FRIEND, true)
        message(NEWER)
        expect(store.getState().lastMessageIds[DM]).toBe(OLDER)
        expect(store.getState().mentions[DM]).toBe(1)
    })

    test("a blocked author's message changes nothing", () => {
        const { store, message, relationship } = setup()
        relationship(RelationshipType.BLOCKED, false)
        message(NEWER)
        expect(store.getState().lastMessageIds[DM]).toBeUndefined()
        expect(store.getState().mentions[DM]).toBeUndefined()
    })

    test('an author no longer ignored marks the channel unread again', () => {
        const { store, message, relationship } = setup()
        relationship(RelationshipType.FRIEND, true)
        relationship(RelationshipType.FRIEND, false)
        message(NEWER)
        expect(store.getState().lastMessageIds[DM]).toBe(NEWER)
    })
})
