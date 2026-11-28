/// <reference types="bun" />
import { describe, expect, mock, test } from 'bun:test'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { Session } from '../core/session'

await stubNativeModules()
mock.module('../core/accounts', () => ({ updateAccount: () => {} }))
const { Emitter } = await import('../core/events')
const { guildsStore } = await import('./guilds')
const { channelsStore } = await import('./channels/channels')
const { threadsStore } = await import('./channels/threads')
const { expressionsStore } = await import('./expressions')
const { readStatesStore } = await import('./readStates')
const { usersStore } = await import('./users')

function createHarness() {
    const dispatch = new Emitter<Record<string, unknown>>()
    const stores = new Map<unknown, unknown>()
    const session = {
        userId: 'u1',
        gateway: { dispatch },
        registerClientState: () => {},
        get: (def: { create: (s: Session) => unknown }) => {
            let s = stores.get(def)
            if (!s) {
                s = def.create(session)
                stores.set(def, s)
            }
            return s
        },
    } as unknown as Session

    const users = session.get(usersStore)
    const guilds = session.get(guildsStore)
    const expressions = session.get(expressionsStore)
    const channels = session.get(channelsStore)
    const threads = session.get(threadsStore)
    const readStates = session.get(readStatesStore)
    return {
        dispatch,
        users,
        guilds,
        expressions,
        channels,
        threads,
        readStates,
    }
}

const fullReady = {
    session_id: 's1',
    resume_gateway_url: 'wss://r',
    user: {
        id: 'u1',
        username: 'me',
        global_name: 'Me',
        avatar: null,
        discriminator: '0',
        premium_type: 2,
    },
    read_state: {
        version: 42,
        partial: false,
        entries: [{ id: 'c1', last_message_id: '100', mention_count: 1 }],
    },
    guilds: [
        {
            id: 'g1',
            data_mode: 'full',
            version: 10,
            properties: { name: 'Guild 1', icon: null, owner_id: 'u1' },
            roles: [{ id: 'g1', permissions: '0', version: 10 }],
            channels: [
                {
                    id: 'c1',
                    type: 0,
                    name: 'general',
                    last_message_id: '105',
                    version: 10,
                },
            ],
            threads: [
                {
                    id: 't1',
                    type: 11,
                    parent_id: 'c1',
                    name: 'thread',
                    member: { flags: 0 },
                },
            ],
            emojis: [{ id: 'e1', name: 'wave' }],
            stickers: [{ id: 'st1', name: 'hi', format_type: 1 }],
        },
        {
            id: 'g2',
            data_mode: 'full',
            version: 5,
            properties: { name: 'Guild 2', icon: null, owner_id: 'u1' },
            roles: [{ id: 'g2', permissions: '0', version: 5 }],
            channels: [{ id: 'c2', type: 0, name: 'chat', version: 5 }],
            threads: [],
            emojis: [],
            stickers: [],
        },
    ],
    merged_members: [
        [{ user_id: 'u1', roles: ['r1'] }],
        [{ user_id: 'u1', roles: [] }],
    ],
    private_channels: [
        { id: 'dm1', type: 1, recipient_ids: ['u2'], last_message_id: '50' },
    ],
    users: [
        {
            id: 'u2',
            username: 'friend',
            global_name: null,
            avatar: null,
            discriminator: '0',
        },
    ],
}

describe('chunked READY equivalence', () => {
    test('produces identical store states to monolithic READY', () => {
        const mono = createHarness()
        mono.dispatch.emit('READY', fullReady)

        const chunked = createHarness()
        chunked.dispatch.emit('ISOCORD_READY_START', {
            session_id: fullReady.session_id,
            resume_gateway_url: fullReady.resume_gateway_url,
            user: fullReady.user,
            read_state: fullReady.read_state,
            guild_ids: ['g1', 'g2'],
        })
        chunked.dispatch.emit('ISOCORD_READY_GUILD_BATCH', {
            guilds: [fullReady.guilds[0]],
            merged_members: [fullReady.merged_members[0]],
        })
        chunked.dispatch.emit('ISOCORD_READY_GUILD_BATCH', {
            guilds: [fullReady.guilds[1]],
            merged_members: [fullReady.merged_members[1]],
        })
        chunked.dispatch.emit('ISOCORD_READY_PRIVATE_CHANNELS_BATCH', {
            private_channels: fullReady.private_channels,
        })
        chunked.dispatch.emit('ISOCORD_READY_USERS_BATCH', {
            users: fullReady.users,
        })
        chunked.dispatch.emit('ISOCORD_READY_COMPLETE', {})

        expect(chunked.users.getState().users).toEqual(
            mono.users.getState().users,
        )
        expect(chunked.guilds.getState().guilds.g1?.myRoles).toEqual(['r1'])
        expect(Object.keys(chunked.guilds.getState().guilds)).toEqual(
            Object.keys(mono.guilds.getState().guilds),
        )
        expect(chunked.channels.getState()).toEqual(mono.channels.getState())
        expect(chunked.threads.getState()).toEqual(mono.threads.getState())
        expect(chunked.expressions.getState()).toEqual(
            mono.expressions.getState(),
        )
        expect(chunked.readStates.getState()).toEqual(
            mono.readStates.getState(),
        )
    })
})
