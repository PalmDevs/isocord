import { describe, expect, test } from 'bun:test'
import {
    areChannelsLocked,
    dragRows,
    isValidDrop,
    moveRows,
    nearestValidSlot,
    positionsAfterMove,
} from './channelsOrder'
import type { ChannelSettingsRow } from './channelsOrder'

type Row = ChannelSettingsRow
const row = (id: string, parentId: string | null, voice = false): Row => ({
    type: 'channel',
    id,
    parentId,
    voice,
})
const category = (id: string): Row => ({
    type: 'category',
    id,
    parentId: null,
    voice: false,
})
const at = (id: string, position: number) => ({ id, type: 0, position })

// top, A [a1, a2, av], B [b1], as channelRows lists them.
const rows = [
    row('top', null),
    category('A'),
    row('a1', 'A'),
    row('a2', 'A'),
    row('av', 'A', true),
    category('B'),
    row('b1', 'B'),
]
const channels = [
    at('top', 0),
    at('A', 0),
    at('a1', 0),
    at('a2', 1),
    at('av', 2),
    at('B', 1),
    at('b1', 0),
]
const ids = (list: { id: string }[]) => list.map(row => row.id)

describe('moves', () => {
    test('a channel lands in the category above it', () => {
        const result = moveRows(rows, rows, 2, 5)
        expect(ids(result)).toEqual(['top', 'A', 'a2', 'av', 'B', 'a1', 'b1'])
        expect(result.find(row => row.id === 'a1')?.parentId).toBe('B')
        expect(positionsAfterMove(channels, rows, result)).toEqual([
            { id: 'a2', position: 0 },
            { id: 'av', position: 1 },
            { id: 'a1', position: 0, parent_id: 'B' },
            { id: 'b1', position: 1 },
        ])
    })
    test('a channel above the first category leaves its category', () => {
        const result = moveRows(rows, rows, 2, 0)
        expect(result.find(row => row.id === 'a1')?.parentId).toBeNull()
    })
    test('a category takes its channels', () => {
        const shown = dragRows(rows, 5)
        expect(ids(shown)).toEqual(['top', 'A', 'a1', 'a2', 'av', 'B'])
        const result = moveRows(rows, shown, 5, 1)
        expect(ids(result)).toEqual(['top', 'B', 'b1', 'A', 'a1', 'a2', 'av'])
        expect(positionsAfterMove(channels, rows, result)).toEqual([
            { id: 'B', position: 0 },
            { id: 'A', position: 1 },
        ])
    })
    test('a category may not land among another category’s channels', () => {
        const shown = dragRows(rows, 5)
        const result = moveRows(rows, shown, 5, 3)
        expect(isValidDrop(rows, result, 'B')).toBe(false)
        expect(nearestValidSlot(rows, shown, 5, 3)).toBe(1)
    })
    test('a voice channel may not land above a text one', () => {
        expect(isValidDrop(rows, moveRows(rows, rows, 4, 2), 'av')).toBe(false)
        expect(nearestValidSlot(rows, rows, 4, 2)).toBe(4)
    })
})

describe('areChannelsLocked', () => {
    const overwrite = (id: string, allow: string) => ({
        id,
        type: 0,
        allow,
        deny: '0',
    })
    test('matches the same overwrites, @everyone empty by default', () => {
        const category = {
            id: 'A',
            type: 4,
            permission_overwrites: [overwrite('r', '1024')],
        }
        const synced = {
            id: 'a',
            type: 0,
            permission_overwrites: [
                overwrite('r', '1024'),
                overwrite('g', '0'),
            ],
        }
        expect(areChannelsLocked(synced, category, 'g')).toBe(true)
        const changed = {
            ...synced,
            permission_overwrites: [overwrite('r', '2048')],
        }
        expect(areChannelsLocked(changed, category, 'g')).toBe(false)
    })
})
