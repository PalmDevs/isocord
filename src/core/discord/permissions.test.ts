/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import {
    applyThreadPermissions,
    computePermissions,
    isRoleRequired,
    memberCanView,
    Permission,
} from './permissions'

const ME = 'me'
const VIEW = Permission.VIEW_CHANNEL
const SEND = Permission.SEND_MESSAGES

function guild(everyone: bigint, myRoles: string[] = [], roles = {}) {
    return {
        id: 'g',
        ownerId: 'owner',
        myRoles,
        roles: { g: { permissions: String(everyone) }, ...roles },
    }
}

/** A channel that counts how often its overwrites are read. */
function countingChannel() {
    const reads = { count: 0 }
    const channel = {
        type: 0,
        get permission_overwrites() {
            reads.count++
            return []
        },
    }
    return { channel, reads }
}

describe('computePermissions', () => {
    test('applies everyone, role and member overwrites in order', () => {
        const g = guild(VIEW | SEND, ['r'], {
            r: { permissions: String(Permission.ADD_REACTIONS) },
        })
        const channel = {
            type: 0,
            permission_overwrites: [
                { id: 'g', type: 0, allow: '0', deny: String(SEND) },
                { id: 'r', type: 0, allow: String(SEND), deny: '0' },
                { id: ME, type: 1, allow: '0', deny: String(VIEW) },
            ],
        }
        expect(computePermissions(g, channel, ME)).toBe(
            Permission.ADD_REACTIONS | SEND,
        )
    })

    test('a lurker or pending member only reads', () => {
        const all = VIEW | SEND | Permission.READ_MESSAGE_HISTORY
        const read = VIEW | Permission.READ_MESSAGE_HISTORY
        expect(
            computePermissions({ ...guild(all), lurking: true }, undefined, ME),
        ).toBe(read)
        expect(
            computePermissions(
                { ...guild(all), myPending: true },
                undefined,
                ME,
            ),
        ).toBe(read)
    })

    test('a timeout or an AutoMod quarantine spares administrators', () => {
        const all = VIEW | SEND | Permission.READ_MESSAGE_HISTORY
        const read = VIEW | Permission.READ_MESSAGE_HISTORY
        const later = new Date(Date.now() + 60_000).toISOString()
        const earlier = new Date(Date.now() - 60_000).toISOString()
        expect(
            computePermissions(
                { ...guild(all), myTimeoutUntil: later },
                undefined,
                ME,
            ),
        ).toBe(read)
        expect(
            computePermissions(
                { ...guild(all), myTimeoutUntil: earlier },
                undefined,
                ME,
            ),
        ).toBe(all)
        expect(
            computePermissions(
                { ...guild(all), myMemberFlags: 256 },
                undefined,
                ME,
            ),
        ).toBe(read)
        const admin = Permission.ADMINISTRATOR
        expect(
            computePermissions(
                { ...guild(admin), myTimeoutUntil: later, myMemberFlags: 256 },
                undefined,
                ME,
            ),
        ).toBe(~0n)
    })

    test('another member is not masked by the current user state', () => {
        expect(
            memberCanView(
                { ...guild(VIEW), lurking: true, myPending: true },
                undefined,
                'other',
                [],
            ),
        ).toBe(true)
    })

    test('owner and administrator hold every bit', () => {
        expect(computePermissions(guild(0n), undefined, 'owner')).toBe(~0n)
        const admin = guild(0n, ['a'], {
            a: { permissions: String(Permission.ADMINISTRATOR) },
        })
        expect(computePermissions(admin, undefined, ME)).toBe(~0n)
    })

    test('a repeated call for the same guild, channel and user is a lookup', () => {
        const g = guild(VIEW)
        const { channel, reads } = countingChannel()
        const first = computePermissions(g, channel, ME)
        const readsAfterFirst = reads.count
        expect(readsAfterFirst).toBeGreaterThan(0)
        expect(computePermissions(g, channel, ME)).toBe(first)
        expect(reads.count).toBe(readsAfterFirst)
    })

    test('a replaced guild or channel is recomputed', () => {
        const channel = { type: 0 }
        expect(computePermissions(guild(VIEW), channel, ME)).toBe(VIEW)
        expect(computePermissions(guild(VIEW | SEND), channel, ME)).toBe(
            VIEW | SEND,
        )
        const denied = {
            type: 0,
            permission_overwrites: [
                { id: 'g', type: 0, allow: '0', deny: String(VIEW) },
            ],
        }
        const g = guild(VIEW)
        expect(computePermissions(g, channel, ME)).toBe(VIEW)
        expect(computePermissions(g, denied, ME)).toBe(0n)
    })

    test('the user id is part of the key', () => {
        const g = guild(VIEW)
        const channel = {
            type: 0,
            permission_overwrites: [
                { id: 'other', type: 1, allow: String(SEND), deny: '0' },
            ],
        }
        expect(computePermissions(g, channel, 'other')).toBe(VIEW | SEND)
        expect(computePermissions(g, channel, ME)).toBe(VIEW)
    })
})

describe('applyThreadPermissions', () => {
    const IN_THREADS = Permission.SEND_MESSAGES_IN_THREADS
    const open = { thread_metadata: { locked: false } }
    const locked = { thread_metadata: { locked: true } }

    test('a thread in a channel the user cannot send in can be sent in', () => {
        expect(applyThreadPermissions(open, VIEW | IN_THREADS)).toBe(
            VIEW | IN_THREADS | SEND,
        )
    })

    test('the parent allowing messages does not allow them in threads', () => {
        expect(applyThreadPermissions(open, VIEW | SEND)).toBe(VIEW)
    })

    test('a locked thread is for moderators only', () => {
        const member = VIEW | SEND | IN_THREADS
        expect(applyThreadPermissions(locked, member)).toBe(VIEW | IN_THREADS)
        const moderator = member | Permission.MANAGE_THREADS
        expect(applyThreadPermissions(locked, moderator)).toBe(moderator)
    })

    test('an owner keeps every bit', () => {
        expect(applyThreadPermissions(locked, ~0n)).toBe(~0n)
    })
})

describe('isRoleRequired', () => {
    const TEXT = 0
    const VOICE = 2
    const everyone = (allow: bigint, deny: bigint) => ({
        id: 'g',
        type: 0,
        allow: String(allow),
        deny: String(deny),
    })

    test('locks a channel @everyone cannot see', () => {
        const g = guild(VIEW | SEND)
        expect(isRoleRequired(g, { type: TEXT })).toBe(false)
        expect(
            isRoleRequired(g, {
                type: TEXT,
                permission_overwrites: [everyone(0n, VIEW)],
            }),
        ).toBe(true)
    })

    test('locks a voice channel @everyone cannot connect to', () => {
        const CONNECT = Permission.CONNECT
        expect(isRoleRequired(guild(VIEW | CONNECT), { type: VOICE })).toBe(
            false,
        )
        expect(isRoleRequired(guild(VIEW), { type: VOICE })).toBe(true)
        expect(
            isRoleRequired(guild(VIEW), {
                type: VOICE,
                permission_overwrites: [everyone(CONNECT, 0n)],
            }),
        ).toBe(false)
    })
})
