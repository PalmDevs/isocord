/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { Session } from '../core/session'

await stubNativeModules()
const { Emitter } = await import('../core/events')
const { membersStore } = await import('./members')

const GUILD = '10'
const USER = '2'
const UNTIL = '2026-01-01T00:00:00.000000+00:00'

/** Returns the store on a session that has only a gateway dispatcher, holding one member. */
function setup() {
    const dispatch = new Emitter<Record<string, unknown>>()
    const session = { userId: '1', gateway: { dispatch } } as unknown as Session
    const store = membersStore.create(session)
    store.getState().put(GUILD, [[USER, { roles: [] }]])
    const update = (fields: object) =>
        dispatch.emit('GUILD_MEMBER_UPDATE', {
            guild_id: GUILD,
            user: { id: USER },
            roles: [],
            ...fields,
        })
    const timeout = () =>
        store.getState().members[GUILD]?.[USER]?.communication_disabled_until
    return { update, timeout }
}

test('GUILD_MEMBER_UPDATE sets and lifts a timeout when nothing else changed', () => {
    const { update, timeout } = setup()
    update({ communication_disabled_until: UNTIL })
    expect(timeout()).toBe(UNTIL)
    update({ communication_disabled_until: null })
    expect(timeout()).toBeNull()
})

test('GUILD_MEMBER_UPDATE without the timeout field keeps it', () => {
    const { update, timeout } = setup()
    update({ communication_disabled_until: UNTIL })
    update({ nick: 'new' })
    expect(timeout()).toBe(UNTIL)
})
