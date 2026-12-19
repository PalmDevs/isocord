import { describe, expect, test } from 'bun:test'
import { MessageType } from '../../core/discord/messages'
import { withReferencesChanged, withReferencesDeleted } from './referenceEdits'
import type { Message } from '../readStates'

const original = { id: '1', content: 'before' } as unknown as Message
const reply = {
    id: '2',
    type: MessageType.REPLY,
    message_reference: { message_id: '1' },
    referenced_message: original,
} as unknown as Message
const other = { id: '3', content: 'unrelated' } as unknown as Message

describe('replies to a changed message', () => {
    test('carry the edit', () => {
        const [edited] = withReferencesChanged(
            [reply, other],
            new Set(['1']),
            referenced => referenced && { ...referenced, content: 'after' },
        )
        expect(edited?.referenced_message?.content).toBe('after')
    })

    test('show it deleted', () => {
        const [deleted] = withReferencesDeleted([reply], new Set(['1']))
        expect(deleted?.referenced_message).toBeNull()
    })

    test('stay the same list when no reply matches', () => {
        const messages = [reply, other]
        expect(withReferencesDeleted(messages, new Set(['3']))).toBe(messages)
    })
})
