/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { snowflakeFromTimestamp } from '../core/discord/snowflake'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { Session } from '../core/session'
import type { Channel } from './channels/channels'

await stubNativeModules()
const { isPostNew, isPostUnread } = await import('./forumReadStates')
const { readStatesStore } = await import('./readStates')
const { channelsStore } = await import('./channels/channels')

const BASE = Date.parse('2026-06-01T00:00:00.000Z')
const at = (seconds: number) => snowflakeFromTimestamp(BASE + seconds * 1000)
const date = (seconds: number) => new Date(BASE + seconds * 1000).toISOString()

/** A post created at 100 s, with its newest message there too. */
const post = (fields: Partial<Channel> = {}): Channel => ({
    id: at(100),
    type: 11,
    last_message_id: at(100),
    thread_metadata: { archived: false, archive_timestamp: date(100) },
    ...fields,
})
const reads = (
    acks: Record<string, string> = {},
    lastMessageIds: Record<string, string> = {},
) => ({ acks, lastMessageIds })
const closed = { archived: true, archive_timestamp: date(200) }

describe('isPostUnread', () => {
    test('a post never opened is unread', () => {
        expect(isPostUnread(reads(), post())).toBe(true)
        expect(
            isPostUnread(reads(), post({ thread_metadata: undefined })),
        ).toBe(true)
    })
    test('a post read to its end is read, and unread after a message', () => {
        const opened = { [at(100)]: at(100) }
        expect(isPostUnread(reads(opened), post())).toBe(false)
        expect(
            isPostUnread(reads(opened), post({ last_message_id: at(110) })),
        ).toBe(true)
    })
    test('the newer of the two newest messages counts', () => {
        const opened = { [at(100)]: at(105) }
        const tracked = (seconds: number) =>
            reads(opened, { [at(100)]: at(seconds) })
        expect(isPostUnread(tracked(110), post())).toBe(true)
        expect(
            isPostUnread(tracked(100), post({ last_message_id: at(110) })),
        ).toBe(true)
        expect(isPostUnread(tracked(104), post())).toBe(false)
    })
    test('a joined post counts as read up to five seconds before the join', () => {
        const joined = (last: number) =>
            post({
                last_message_id: at(last),
                member: { flags: 0, join_timestamp: date(200) },
            })
        expect(isPostUnread(reads(), joined(194))).toBe(false)
        expect(isPostUnread(reads(), joined(196))).toBe(true)
    })
    test('a reopened post counts as read up to the reopening', () => {
        const reopened = (last: number) =>
            post({
                last_message_id: at(last),
                thread_metadata: {
                    archived: false,
                    archive_timestamp: date(200),
                },
            })
        expect(isPostUnread(reads(), reopened(199))).toBe(false)
        expect(isPostUnread(reads(), reopened(201))).toBe(true)
    })
    test('a closed post, or one without messages, is read', () => {
        expect(
            isPostUnread(
                reads({ [at(100)]: at(100) }),
                post({ last_message_id: at(300), thread_metadata: closed }),
            ),
        ).toBe(false)
        expect(isPostUnread(reads(), post({ last_message_id: null }))).toBe(
            false,
        )
    })
})

describe('isPostNew', () => {
    const isNew = (viewed: number, joined = 0, fields: Partial<Channel> = {}) =>
        isPostNew(reads(), post(fields), at(viewed), date(joined))

    test('only a post newer than the last view is new', () => {
        expect(isNew(99)).toBe(true)
        expect(isNew(100)).toBe(false)
        expect(isNew(101)).toBe(false)
    })
    test('a new message does not make an old post new', () => {
        expect(isNew(150, 0, { last_message_id: at(200) })).toBe(false)
    })
    test('a post the user opened is not new, read to its end or not', () => {
        const opened = { [at(100)]: at(100) }
        expect(
            isPostNew(
                reads(opened),
                post({ last_message_id: at(110) }),
                at(0),
                date(0),
            ),
        ).toBe(false)
    })
    test('a post from before the user joined, or a closed one, is not new', () => {
        expect(isNew(0, 101)).toBe(false)
        expect(isNew(0, 0, { thread_metadata: closed })).toBe(false)
    })
})

describe('a forum', () => {
    const channels: Record<string, Channel> = {
        forum: { id: 'forum', type: 15, guild_id: 'g' },
        text: { id: 'text', type: 0, guild_id: 'g' },
    }
    /** The read states of a session that has the channels. */
    function create() {
        const handlers = new Map<string, (event: unknown) => void>()
        const session = {
            userId: 'me',
            gateway: {
                dispatch: {
                    on: (type: string, handler: (event: unknown) => void) =>
                        handlers.set(type, handler),
                },
            },
            registerClientState: () => {},
            get: (definition: unknown) => ({
                getState: () =>
                    definition === channelsStore
                        ? { channels, byGuild: {} }
                        : { guilds: {} },
                subscribe: () => {},
            }),
        } as unknown as Session
        const store = readStatesStore.create(session)
        return {
            state: () => store.getState(),
            post: (id: string, parent: string, owner = 'other') =>
                handlers.get('THREAD_CREATE')?.(
                    post({ id, parent_id: parent, owner_id: owner }),
                ),
        }
    }

    test('has its newest post as its newest message', () => {
        const { state, post: add } = create()
        add(at(100), 'forum')
        expect(state().lastMessageIds.forum).toBe(at(100))
        expect(state().acks.forum).toBeUndefined()
    })
    test('does not go back to an older post the user was added to', () => {
        const { state, post: add } = create()
        add(at(100), 'forum')
        add(at(50), 'forum', 'me')
        expect(state().lastMessageIds.forum).toBe(at(100))
        expect(state().acks.forum).toBeUndefined()
    })
    test("is read up to the user's own post", () => {
        const { state, post: add } = create()
        add(at(100), 'forum', 'me')
        expect(state().acks.forum).toBe(at(100))
    })
    test('is not a text channel with a thread', () => {
        const { state, post: add } = create()
        add(at(100), 'text', 'me')
        expect(state().lastMessageIds.text).toBeUndefined()
        expect(state().acks.text).toBeUndefined()
    })
})
