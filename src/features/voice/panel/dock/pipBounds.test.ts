import { expect, test } from 'bun:test'
import { pipBottom } from './pipBounds'

const BOUNDS = { height: 1000, pipTop: 80, pipFloor: 50, pipClearance: 16 }
const PIP_HEIGHT = 200

test('rests over the floor without a keyboard', () => {
    expect(pipBottom(BOUNDS, 0, PIP_HEIGHT)).toBe(934)
})

test('rests over the keyboard, which covers the floor', () => {
    expect(pipBottom(BOUNDS, 300, PIP_HEIGHT)).toBe(684)
})

test('stays on the floor while the keyboard is lower than it', () => {
    expect(pipBottom(BOUNDS, 30, PIP_HEIGHT)).toBe(934)
})

test('keeps to the top when the keyboard leaves too little room', () => {
    expect(pipBottom(BOUNDS, 800, PIP_HEIGHT)).toBe(280)
})
