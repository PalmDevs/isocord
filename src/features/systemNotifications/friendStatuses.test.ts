/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../chat/rows/nativeStubs'
import type { PresenceUpdate } from '../../stores/presences'

await stubNativeModules()
const { createStatusFilter } = await import('./friendStatuses')

const presence = (
    state: string | null,
    changes: Partial<PresenceUpdate> = {},
): PresenceUpdate => ({
    user: { id: 'friend' },
    status: 'online',
    activities: state === null ? [] : [{ type: 4, state }],
    ...changes,
})
const filter = () => createStatusFilter(id => id === 'friend')

test('the first presence and each new status are news', () => {
    const { changed } = filter()
    expect(changed(presence('a'))).toBe(true)
    expect(changed(presence('b'))).toBe(true)
    expect(changed(presence(null))).toBe(true)
    expect(changed(presence('b'))).toBe(true)
})

test('repeats and games are not', () => {
    const { changed } = filter()
    changed(presence('a'))
    expect(changed(presence('a'))).toBe(false)
    expect(changed(presence('a', { status: 'idle' }))).toBe(false)
    const playing = [
        { type: 0, name: 'Game', state: 'In a match' },
        { type: 4, state: 'a' },
    ]
    expect(changed(presence('a', { activities: playing }))).toBe(false)
})

test('going offline and the emoji are', () => {
    const { changed } = filter()
    changed(presence(null))
    expect(changed(presence(null, { status: 'offline' }))).toBe(true)
    changed(presence('a'))
    const emoji = { name: '🎉' }
    expect(
        changed(
            presence('a', { activities: [{ type: 4, state: 'a', emoji }] }),
        ),
    ).toBe(true)
})

test('a new session learns its first presence again', () => {
    const { changed, forget } = filter()
    changed(presence('a'))
    forget()
    expect(changed(presence('a'))).toBe(true)
    expect(changed(presence('a'))).toBe(false)
})

test('strangers are not', () => {
    const { changed } = filter()
    expect(changed(presence('a', { user: { id: 'other' } }))).toBe(false)
})

test('supplemental presences name the user by id', () => {
    const { changed } = filter()
    const update = presence('a', { user: undefined, user_id: 'friend' })
    expect(changed(update)).toBe(true)
    expect(changed(presence('a'))).toBe(false)
})

test('a session connecting is, so native sees what it quiets', () => {
    const { changed } = filter()
    changed(presence('a', { processed_at_timestamp: 1 }))
    expect(changed(presence('a'))).toBe(true)
    expect(changed(presence('a'))).toBe(false)
    expect(changed(presence('b', { processed_at_timestamp: 2 }))).toBe(true)
})
