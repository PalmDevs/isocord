import { describe, expect, test } from 'bun:test'
import { withReactionAdded } from './reactionEdits'
import type { Message } from '../readStates'
import type { ReactionChange } from './reactionEdits'

const FIRE = { id: null, name: '\u{1F525}' }
const COLORS = ['#ff7a00', '#ffcc4d']

const mine: ReactionChange = { emoji: FIRE, burst: true, mine: true }
const message = { id: '1', reactions: [] } as unknown as Message

describe('the echo of our own super reaction', () => {
    const shown = withReactionAdded(message, mine)

    test('brings its colours without counting it again', () => {
        const echoed = withReactionAdded(shown, {
            ...mine,
            burstColors: COLORS,
        })
        expect(echoed.reactions).toHaveLength(1)
        expect(echoed.reactions?.[0]).toMatchObject({
            count: 1,
            me_burst: true,
            burst_colors: COLORS,
        })
    })

    test('keeps the colours the reaction already has', () => {
        const coloured = withReactionAdded(shown, {
            ...mine,
            burstColors: COLORS,
        })
        expect(
            withReactionAdded(coloured, { ...mine, burstColors: ['#000000'] }),
        ).toBe(coloured)
    })

    test('changes nothing without colours', () => {
        expect(withReactionAdded(shown, mine)).toBe(shown)
    })
})
