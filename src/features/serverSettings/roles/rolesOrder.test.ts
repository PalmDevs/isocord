import { describe, expect, test } from 'bun:test'
import { shiftOf } from '../shared/listDrag'
import { movableRange, positionsAfterMove } from './rolesOrder'
import type { Role } from '../../../stores/guilds'

const role = (id: string, position: number): Role => ({
    id,
    permissions: '0',
    position,
})
const roles = [role('a', 5), role('b', 4), role('c', 3), role('d', 1)]

describe('positionsAfterMove', () => {
    test('moving down hands the range its positions again', () => {
        expect(positionsAfterMove(roles, 0, 2)).toEqual([
            { id: 'b', position: 5 },
            { id: 'c', position: 4 },
            { id: 'a', position: 3 },
        ])
    })
    test('moving up', () => {
        expect(positionsAfterMove(roles, 3, 2)).toEqual([
            { id: 'd', position: 3 },
            { id: 'c', position: 1 },
        ])
    })
    test('no move, no change', () => {
        expect(positionsAfterMove(roles, 1, 1)).toEqual([])
    })
})

describe('movableRange', () => {
    test('starts under the highest role', () => {
        expect(movableRange(roles, 4)).toEqual({ lo: 2, hi: 3 })
        expect(movableRange(roles, Number.POSITIVE_INFINITY)).toEqual({
            lo: 0,
            hi: 3,
        })
        expect(movableRange(roles, 1)).toBeNull()
    })
})

describe('shiftOf', () => {
    test('rows between the held row and where it is go one over', () => {
        expect(shiftOf(0, 2, 1)).toBe(-1)
        expect(shiftOf(0, 2, 2)).toBe(-1)
        expect(shiftOf(0, 2, 3)).toBe(0)
        expect(shiftOf(3, 1, 1)).toBe(1)
        expect(shiftOf(3, 1, 0)).toBe(0)
        expect(shiftOf(2, 2, 2)).toBe(0)
    })
})
