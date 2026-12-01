/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { Session } from '../core/session'

await stubNativeModules()
const { ApiError } = await import('../core/api/rest')
const { acceptInvite, invitesStore, resolveInvite } = await import('./invites')

const INVITE = { code: 'c', guild: { id: 'g', name: 'G' } }

/** A session whose server answers with `answer`, or fails with it. */
function setup(answer: unknown) {
    const server = { answer, requests: 0 }
    const respond = async () => {
        server.requests++
        if (server.answer instanceof Error) throw server.answer
        return server.answer
    }
    let store: ReturnType<typeof invitesStore.create> | undefined
    const session = {
        gateway: { currentSessionId: null },
        rest: { get: respond, post: respond },
        get: () => store,
    } as unknown as Session
    store = invitesStore.create(session)
    const held = store
    return { server, session, entry: () => held.getState().invites.c }
}

test('an invite is asked for once', async () => {
    const { server, session, entry } = setup(INVITE)
    await resolveInvite(session, 'c')
    await resolveInvite(session, 'c', true)
    expect(entry()?.state).toBe('resolved')
    expect(server.requests).toBe(1)
})

test('a failed one is asked for again only by a retry', async () => {
    const { server, session, entry } = setup(new Error('no network'))
    await resolveInvite(session, 'c')
    expect(entry()?.state).toBe('expired')
    server.answer = INVITE
    await resolveInvite(session, 'c')
    expect(server.requests).toBe(1)
    await resolveInvite(session, 'c', true)
    expect(entry()?.state).toBe('resolved')
})

test('a ban is final', async () => {
    const { server, session, entry } = setup(new ApiError(403, { code: 40007 }))
    await resolveInvite(session, 'c')
    await resolveInvite(session, 'c', true)
    expect(entry()?.state).toBe('banned')
    expect(server.requests).toBe(1)
})

test('accepting returns what the server answered, or nothing', async () => {
    const { server, session, entry } = setup(INVITE)
    await resolveInvite(session, 'c')
    server.answer = { ...INVITE, show_verification_form: true }
    expect(await acceptInvite(session, 'c')).toMatchObject({
        show_verification_form: true,
    })
    server.answer = new ApiError(400, { code: 30001, message: 'full' })
    expect(await acceptInvite(session, 'c')).toBeUndefined()
    expect(entry()).toMatchObject({ state: 'error', error: { code: 30001 } })
})
