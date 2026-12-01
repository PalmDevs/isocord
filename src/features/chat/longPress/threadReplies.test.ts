/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { ChannelType } from '../../../core/discord/channelType'
import { Permission } from '../../../core/discord/permissions'
import { stubNativeModules } from '../rows/nativeStubs'
import type { Session } from '../../../core/session'
import type { Channel } from '../../../stores/channels/channels'
import type { Message } from '../../../stores/readStates'

await stubNativeModules()
const { messageActionGroups, messageSwipeActions } = await import('./actions')
const { channelsStore } = await import('../../../stores/channels/channels')
const { guildsStore } = await import('../../../stores/guilds')

const BASE =
    Permission.VIEW_CHANNEL |
    Permission.READ_MESSAGE_HISTORY |
    Permission.SEND_MESSAGES |
    Permission.SEND_MESSAGES_IN_THREADS

const author = { id: 'other', username: 'other', avatar: null }
const message = {
    id: '1',
    channel_id: 'thread',
    type: 0,
    content: 'hi',
    author,
} as Message

/** A thread in a channel that denies @everyone `deny`. */
function world(deny: bigint, locked = false, timeout?: string) {
    const channels: Record<string, Channel> = {
        parent: {
            id: 'parent',
            type: ChannelType.GUILD_TEXT,
            guild_id: 'g',
            permission_overwrites: [
                { id: 'g', type: 0, allow: '0', deny: String(deny) },
            ],
        },
        thread: {
            id: 'thread',
            type: ChannelType.PUBLIC_THREAD,
            guild_id: 'g',
            parent_id: 'parent',
            thread_metadata: {
                archived: false,
                locked,
            } as Channel['thread_metadata'],
        },
    }
    const guild = {
        id: 'g',
        ownerId: 'owner',
        myRoles: [],
        roles: { g: { id: 'g', permissions: String(BASE) } },
        myTimeoutUntil: timeout,
    }
    const states = new Map<unknown, unknown>([
        [channelsStore, { channels }],
        [guildsStore, { guilds: { g: guild } }],
    ])
    const session = {
        userId: 'me',
        get: (definition: unknown) => ({
            getState: () => states.get(definition) ?? {},
        }),
    } as unknown as Session
    const keys = () =>
        messageActionGroups({
            session,
            message,
            composer: {} as never,
            openChannel: () => {},
        })
            .flat()
            .map(action => action.key)
    return {
        swipe: () => messageSwipeActions(session, channels.thread)(message),
        sheetReplies: () => keys().includes('reply'),
    }
}

test('a thread of a channel that takes no messages can be replied in', () => {
    const { swipe, sheetReplies } = world(Permission.SEND_MESSAGES)
    expect(swipe()).toBeDefined()
    expect(sheetReplies()).toBe(true)
})

test('a thread the user cannot send in cannot', () => {
    const { swipe, sheetReplies } = world(Permission.SEND_MESSAGES_IN_THREADS)
    expect(swipe()).toBeUndefined()
    expect(sheetReplies()).toBe(false)
})

test('a locked thread cannot', () => {
    const { swipe, sheetReplies } = world(0n, true)
    expect(swipe()).toBeUndefined()
    expect(sheetReplies()).toBe(false)
})

test('a timed out member cannot, until the timeout ends', () => {
    const future = new Date(Date.now() + 60_000).toISOString()
    const past = new Date(Date.now() - 60_000).toISOString()
    expect(world(0n, false, future).swipe()).toBeUndefined()
    expect(world(0n, false, future).sheetReplies()).toBe(false)
    expect(world(0n, false, past).swipe()).toBeDefined()
})
