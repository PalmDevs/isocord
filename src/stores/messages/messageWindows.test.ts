/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../../features/chat/rows/nativeStubs'
import type { Session } from '../../core/session'
import type { Message } from '../readStates'
import type { MessagesState } from './messageTypes'

await stubNativeModules()
const { addPendingMessage, messagesStore, setAtBottom } = await import(
    './messages'
)
const {
    jumpToMessage,
    jumpToPresent,
    loadMessages,
    loadNewerMessages,
    nearestMessageIndex,
    refreshExpiredHistory,
} = await import('./messageWindows')

const CHANNEL = 'channel'
const author = { id: 'author', username: 'author' } as Message['author']
const message = (id: number): Message => ({
    id: String(id),
    channel_id: CHANNEL,
    author,
})
/** Messages `from` to `to`, newest first. */
const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => message(to - index))

type Query = { limit: number; before?: string; around?: string }

/** A messages store wired to a gateway and REST API that answer with `answer`. */
function chat(
    answer: (query: Query) => Message[] | Promise<Message[]> = () => [],
) {
    const handlers = new Map<string, (event: unknown) => void>()
    const requests: Query[] = []
    const users = { getState: () => ({ upsert: () => {} }) }
    let store: ReturnType<typeof messagesStore.create> | undefined
    const session = {
        userId: 'me',
        gateway: {
            dispatch: {
                on: (type: string, handler: (event: unknown) => void) =>
                    handlers.set(type, handler),
            },
        },
        rest: {
            get: async (_path: string, { query }: { query: Query }) => {
                requests.push(query)
                return answer(query)
            },
        },
        get: (definition: unknown) =>
            definition === messagesStore ? store : users,
    } as unknown as Session
    store = messagesStore.create(session)
    const channel = () => store?.getState().channels[CHANNEL]
    const loaded = (
        messages: Message[],
        hasMore = false,
        hasMoreAfter = false,
    ) =>
        store?.setState({
            channels: {
                [CHANNEL]: {
                    messages,
                    hasMore,
                    hasMoreAfter,
                    loading: false,
                    error: false,
                },
            },
        } satisfies Partial<MessagesState>)
    const receive = (id: number) =>
        handlers.get('MESSAGE_CREATE')?.(message(id))
    const emit = (type: string, event: unknown) => handlers.get(type)?.(event)
    return { session, requests, channel, loaded, receive, emit }
}

test('a new message at the bottom drops the oldest past 100, which load again', () => {
    const { channel, loaded, receive } = chat()
    loaded(range(1, 100))
    receive(101)
    expect(channel()?.messages.length).toBe(100)
    expect(channel()?.messages[0]?.id).toBe('101')
    expect(channel()?.messages.at(-1)?.id).toBe('2')
    expect(channel()?.hasMore).toBe(true)
})

test('away from the bottom, a new message keeps every loaded one', () => {
    const { session, channel, loaded, receive } = chat()
    loaded(range(1, 100))
    setAtBottom(session, CHANNEL, false)
    receive(101)
    expect(channel()?.messages.length).toBe(101)
    expect(channel()?.hasMore).toBe(false)
    // Back at the bottom: the next one trims again.
    setAtBottom(session, CHANNEL, true)
    receive(102)
    expect(channel()?.messages.length).toBe(100)
    expect(channel()?.messages.at(-1)?.id).toBe('3')
})

test('a message being sent at the bottom trims the oldest too', () => {
    const { session, channel, loaded } = chat()
    loaded(range(1, 100))
    addPendingMessage(session, { ...message(101), nonce: '101' })
    expect(channel()?.messages.length).toBe(100)
    expect(channel()?.messages[0]?.state).toBe('sending')
    expect(channel()?.hasMore).toBe(true)
})

test('opening a chat asks for one page of 25, without prefetching the next', async () => {
    const { session, requests, channel } = chat(() => range(1, 25))
    await loadMessages(session, CHANNEL)
    await Promise.resolve()
    expect(requests).toEqual([{ limit: 25, before: undefined }])
    expect(channel()?.hasMore).toBe(true)
})

test('a jump knows which sides have more, as the reference counts them', async () => {
    // 25 back, the target with 13 older and 11 newer: the reference still expects newer ones.
    const { session, channel } = chat(() => range(1, 25))
    expect(await jumpToMessage(session, CHANNEL, '14')).toBe('loaded')
    expect(channel()?.hasMore).toBe(true)
    expect(channel()?.hasMoreAfter).toBe(true)
    // 11 older: none before it are expected.
    const short = chat(() => range(1, 25))
    await jumpToMessage(short.session, CHANNEL, '12')
    expect(short.channel()?.hasMore).toBe(false)
    expect(short.channel()?.hasMoreAfter).toBe(true)
    // 10 newer: the page did not fill that side.
    const recent = chat(() => range(1, 25))
    await jumpToMessage(recent.session, CHANNEL, '15')
    expect(recent.channel()?.hasMoreAfter).toBe(false)
})

test('a jump to a deleted message loads the window around its time', async () => {
    // 20 is gone: the page holds 1 to 19 and 21 to 26.
    const page = [...range(21, 26), ...range(1, 19)]
    const { session, channel } = chat(() => page)
    expect(await jumpToMessage(session, CHANNEL, '20')).toBe('loaded')
    expect(channel()?.messages.length).toBe(page.length)
    expect(nearestMessageIndex(channel()?.messages ?? [], '20')).toBe(6)
    expect(await jumpToMessage(chat(() => []).session, CHANNEL, '20')).toBe(
        'missing',
    )
})

test('an older page that a trim overtook is not merged across the gap', async () => {
    let respond = (_page: Message[]) => {}
    const { session, channel, loaded, receive } = chat(
        () =>
            new Promise(resolve => {
                respond = resolve
            }),
    )
    loaded(range(26, 125), true)
    const loading = loadMessages(session, CHANNEL, true)
    // The user went back to the bottom while the page was on its way.
    receive(126)
    respond(range(1, 25))
    await loading
    expect(channel()?.messages.length).toBe(100)
    expect(channel()?.messages.at(-1)?.id).toBe('27')
    expect(channel()?.loading).toBe(false)
    expect(channel()?.hasMore).toBe(true)
})

test('a window jumped to ignores new messages', () => {
    const { channel, loaded, receive } = chat()
    loaded(range(1, 10), true, true)
    const detached = channel()
    receive(11)
    expect(channel()).toBe(detached)
})

test('a refresh drops the newest message when the server no longer has it', async () => {
    let respond = (_page: Message[]) => {}
    const { session, channel, loaded, receive } = chat(
        () =>
            new Promise(resolve => {
                respond = resolve
            }),
    )
    // Message 11 was deleted while its MESSAGE_DELETE could not arrive.
    loaded(range(1, 11))
    session.get(messagesStore).setState(state => ({
        channels: {
            [CHANNEL]: { ...state.channels[CHANNEL]!, stale: true },
        },
    }))
    const loading = loadMessages(session, CHANNEL)
    // Arrived over the gateway while the page was on its way.
    receive(12)
    respond(range(1, 10))
    await loading
    expect(
        channel()
            ?.messages.map(message => message.id)
            .slice(0, 2),
    ).toEqual(['12', '10'])
})

/** A signed attachment URL whose `ex` lies `fromNow` ms away. */
const signed = (fromNow: number) =>
    `https://media.discordapp.net/attachments/1/2/a.png?ex=${Math.floor((Date.now() + fromNow) / 1000).toString(16)}&is=0&hm=0`
const withImage = (id: number, url: string): Message => ({
    ...message(id),
    attachments: [
        { id: String(id), filename: 'a.png', size: 1, url, proxy_url: url },
    ],
})
const DAY_MS = 24 * 60 * 60 * 1000

test('opening a chat whose attachment URLs expired loads it again with fresh ones', async () => {
    const fresh = signed(DAY_MS)
    const { session, requests, channel, loaded } = chat(() => [
        withImage(2, fresh),
        message(1),
    ])
    loaded([withImage(2, signed(-DAY_MS)), message(1)])
    refreshExpiredHistory(session, CHANNEL)
    await loadMessages(session, CHANNEL)
    expect(requests.length).toBe(1)
    expect(channel()?.messages[0]?.attachments?.[0]?.url).toBe(fresh)
})

test('opening a chat whose attachment URLs are still valid asks for nothing', async () => {
    const { session, requests, loaded } = chat()
    loaded([withImage(2, signed(DAY_MS)), message(1)])
    refreshExpiredHistory(session, CHANNEL)
    await loadMessages(session, CHANNEL)
    expect(requests.length).toBe(0)
})

test('an embed of a proxied external image never counts as expired', async () => {
    const { session, requests, loaded } = chat()
    loaded([
        {
            ...message(1),
            embeds: [
                {
                    type: 'image',
                    image: {
                        url: 'https://images-ext-1.discordapp.net/external/abc/https/example.com/a.png',
                    },
                },
            ],
        },
    ])
    refreshExpiredHistory(session, CHANNEL)
    await loadMessages(session, CHANNEL)
    expect(requests.length).toBe(0)
})

const ids = (messages: Message[] | undefined) =>
    messages?.map(({ id }) => Number(id))

test('a jump back to the present needs no request and has what came meanwhile', async () => {
    const { session, requests, channel, loaded, receive, emit } = chat(() =>
        range(101, 125),
    )
    loaded(range(901, 940), true)
    await jumpToMessage(session, CHANNEL, '113')
    expect(channel()?.hasMoreAfter).toBe(true)
    receive(941)
    emit('MESSAGE_DELETE', { id: '940', channel_id: CHANNEL })
    emit('MESSAGE_UPDATE', {
        id: '939',
        channel_id: CHANNEL,
        content: 'edited',
    })
    // The window itself is left alone.
    expect(ids(channel()?.messages)).toEqual(ids(range(101, 125)))
    await jumpToPresent(session, CHANNEL)
    expect(requests.length).toBe(1)
    expect(ids(channel()?.messages)).toEqual([
        941,
        ...(ids(range(916, 939)) ?? []),
    ])
    expect(channel()?.messages[1]?.content).toBe('edited')
    expect(channel()?.hasMoreAfter).toBe(false)
    expect(channel()?.hasMore).toBe(true)
    expect(channel()?.present).toBeUndefined()
})

test('a second jump keeps the present, a message sent from the window goes with it', async () => {
    const { session, channel, loaded } = chat(({ around }) =>
        around === '113' ? range(101, 125) : range(201, 225),
    )
    loaded(range(901, 910))
    await jumpToMessage(session, CHANNEL, '113')
    await jumpToMessage(session, CHANNEL, '213')
    addPendingMessage(session, { ...message(999), nonce: '999' })
    await jumpToPresent(session, CHANNEL)
    expect(ids(channel()?.messages)).toEqual([
        999,
        ...(ids(range(901, 910)) ?? []),
    ])
    expect(channel()?.messages[0]?.state).toBe('sending')
    expect(channel()?.hasMore).toBe(false)
})

test('a present with possible gaps is not trusted', async () => {
    const { session, requests, channel, loaded } = chat(({ around }) =>
        around ? range(101, 125) : range(951, 960),
    )
    loaded(range(901, 910))
    await jumpToMessage(session, CHANNEL, '113')
    // A reconnect that could not resume.
    const store = session.get(messagesStore)
    store.setState(state => ({
        channels: Object.fromEntries(
            Object.entries(state.channels).map(([id, value]) => [
                id,
                { ...value, stale: true },
            ]),
        ),
    }))
    await jumpToMessage(session, CHANNEL, '1')
    expect(channel()?.present).toBeUndefined()
    await jumpToPresent(session, CHANNEL)
    expect(requests.length).toBe(3)
    expect(ids(channel()?.messages)).toEqual(ids(range(951, 960)))
})

test('scrolling down to the present forgets the kept one', async () => {
    const { session, channel, loaded } = chat(({ around }) =>
        around ? range(101, 125) : range(126, 130),
    )
    loaded(range(126, 130))
    await jumpToMessage(session, CHANNEL, '113')
    expect(channel()?.present).toBeDefined()
    await loadNewerMessages(session, CHANNEL)
    expect(channel()?.hasMoreAfter).toBe(false)
    expect(channel()?.present).toBeUndefined()
})
