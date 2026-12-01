/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { ChannelFlags } from '../core/discord/channelFlags'
import { TagSetting, ThreadSortBy } from '../core/discord/forum'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { Session } from '../core/session'
import type { Channel } from './channels/channels'
import type { ForumQuery } from './forumPosts'

await stubNativeModules()
const { feedKey, forumPostsStore, loadForumPage } = await import('./forumPosts')
const { channelsStore } = await import('./channels/channels')

const FORUM = 'forum'
const PAGE = 25
const QUERY: ForumQuery = {
    sortBy: ThreadSortBy.LAST_MESSAGE_TIME,
    tagIds: [],
    tagSetting: TagSetting.MATCH_SOME,
}

type Request = { archived?: boolean; offset: number; name?: string }

const post = (id: string, closed = false, flags = 0) =>
    ({
        id,
        type: 11,
        parent_id: FORUM,
        flags,
        thread_metadata: { archived: closed },
    }) as Channel
const posts = (prefix: string, count: number, closed = false) =>
    Array.from({ length: count }, (_, i) => post(`${prefix}${i}`, closed))

/** A forum whose server holds `all` and answers thread searches as Discord does. */
function forum(initial: Channel[]) {
    const server = { posts: initial, failing: false }
    const requests: Request[] = []
    const handlers = new Map<string, (event: unknown) => void>()
    let store: ReturnType<typeof forumPostsStore.create> | undefined
    const session = {
        userId: 'me',
        gateway: {
            dispatch: {
                on: (type: string, handler: (event: unknown) => void) =>
                    handlers.set(type, handler),
            },
        },
        rest: {
            get: async (_path: string, { query }: { query: Request }) => {
                requests.push(query)
                if (server.failing) throw new Error('down')
                const found = server.posts.filter(
                    ({ thread_metadata }) =>
                        query.archived === undefined ||
                        thread_metadata?.archived === query.archived,
                )
                return {
                    threads: found.slice(query.offset, query.offset + PAGE),
                    has_more: query.offset + PAGE < found.length,
                }
            },
        },
        get: (definition: unknown) =>
            definition === forumPostsStore
                ? store
                : definition === channelsStore
                  ? { getState: () => ({ channels: {} }) }
                  : { getState: () => ({ upsert: () => {} }) },
    } as unknown as Session
    store = forumPostsStore.create(session)
    const feed = (query = QUERY) =>
        store?.getState().feeds[feedKey(FORUM, query)]
    return {
        server,
        requests,
        feed,
        load: (query = QUERY, reset = false) =>
            loadForumPage(session, FORUM, query, reset),
        emit: (type: string, event: unknown) => handlers.get(type)?.(event),
        /** How many times the feed changed while `run` ran, and what it showed each time. */
        watch: async (run: () => Promise<void>, onChange?: () => void) => {
            const seen: number[] = []
            const off = store?.subscribe(() => {
                seen.push(feed()?.ids.length ?? 0)
                onChange?.()
            })
            await run()
            off?.()
            return seen
        },
    }
}

const ids = (list: Channel[]) => list.map(({ id }) => id)

describe('loading a forum', () => {
    test('open posts come first, whatever their activity', async () => {
        const open = posts('o', 3)
        const closed = posts('c', 2, true)
        const { load, feed, requests } = forum([...closed, ...open])
        await load()
        expect(feed()?.ids).toEqual(ids([...open, ...closed]))
        expect(requests.map(r => [r.archived, r.offset])).toEqual([
            [false, 0],
            [true, 0],
        ])
        expect(feed()).toMatchObject({ hasMore: false, loading: false })
    })

    test('closed posts wait for every open page', async () => {
        const open = posts('o', 30)
        const closed = posts('c', 30, true)
        const { load, feed, requests } = forum([...open, ...closed])
        await load()
        expect(feed()?.ids).toEqual(ids(open.slice(0, PAGE)))
        await load()
        expect(feed()?.ids).toEqual(ids([...open, ...closed.slice(0, PAGE)]))
        await load()
        expect(feed()?.ids).toEqual(ids([...open, ...closed]))
        expect(feed()?.hasMore).toBe(false)
        expect(requests.map(r => [r.archived, r.offset])).toEqual([
            [false, 0],
            [false, 25],
            [true, 0],
            [true, 25],
        ])
    })

    test('a forum with closed posts only shows them', async () => {
        const closed = posts('c', 2, true)
        const { load, feed } = forum(closed)
        await load()
        expect(feed()?.ids).toEqual(ids(closed))
    })

    test('it stays loading until the closed posts are in', async () => {
        const { load, feed, watch } = forum(posts('c', 1, true))
        const empty: Array<boolean | undefined> = []
        await watch(load, () => {
            if (feed()?.ids.length === 0) empty.push(feed()?.loading)
        })
        // Loading started, and the open posts came back empty.
        expect(empty).toEqual([true, true])
        expect(feed()?.loading).toBe(false)
    })

    test('a search has one list of both', async () => {
        const query = { ...QUERY, name: 'text' }
        const { load, feed, requests } = forum(posts('p', 30))
        await load(query)
        await load(query)
        expect(requests.map(r => [r.archived, r.offset])).toEqual([
            [undefined, 0],
            [undefined, 25],
        ])
        expect(feed(query)?.ids).toHaveLength(30)
    })
})

describe('changes between pages', () => {
    test('a deleted open post skips no other', async () => {
        const open = posts('o', 30)
        const { load, feed, server, emit } = forum(open)
        await load()
        server.posts = open.slice(1)
        emit('THREAD_DELETE', { id: 'o0' })
        await load()
        expect(feed()?.ids).toEqual(ids(open.slice(1)))
    })

    test('an open post closed meanwhile skips no other', async () => {
        const open = posts('o', 30)
        const { load, feed, server, emit } = forum(open)
        await load()
        const closed = post('o0', true)
        server.posts = [closed, ...open.slice(1)]
        emit('THREAD_UPDATE', closed)
        await load()
        expect([...(feed()?.ids ?? [])].sort()).toEqual(ids(open).sort())
    })
})

describe('refreshing', () => {
    test('open and closed posts change together', async () => {
        const { load, watch } = forum([
            ...posts('o', 2),
            ...posts('c', 2, true),
        ])
        await load()
        const seen = await watch(() => load(QUERY, true))
        expect(new Set(seen)).toEqual(new Set([4]))
    })

    test('it keeps pinned posts and starts over', async () => {
        const pinned = post('pin', false, ChannelFlags.PINNED)
        const { load, feed, server, requests } = forum([
            pinned,
            ...posts('o', 1),
        ])
        await load()
        server.posts = posts('n', 1)
        await load(QUERY, true)
        expect(feed()?.ids).toEqual(['pin', 'n0'])
        expect(requests.at(-2)).toMatchObject({ archived: false, offset: 0 })
    })

    test('a failure leaves the posts and can be refreshed away', async () => {
        const { load, feed, server } = forum(posts('o', 2))
        await load()
        server.failing = true
        await load(QUERY, true)
        expect(feed()).toMatchObject({ failed: true, loading: false })
        expect(feed()?.ids).toHaveLength(2)
        server.failing = false
        await load(QUERY, true)
        expect(feed()).toMatchObject({ failed: false, hasMore: false })
    })
})
