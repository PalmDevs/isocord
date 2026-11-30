import { describe, expect, test } from 'bun:test'
import { MessageType } from '../../../../core/discord/messages'
import { allowedMentionsForEdit } from './allowedMentions'
import type { Message } from '../../../../stores/readStates'

const author = { id: 'a', username: 'a', avatar: null }
const other = { id: 'b', username: 'b', avatar: null }
const original: Message = { id: 'o', channel_id: 'c', author: other }

function reply(mentions: Message['mentions']): Message {
    return {
        id: 'r',
        channel_id: 'c',
        author,
        type: MessageType.REPLY,
        mentions,
    }
}

describe('allowedMentionsForEdit', () => {
    test('a reply without a ping stays without one', () => {
        expect(allowedMentionsForEdit(reply([]), original)).toEqual({
            parse: ['users', 'roles', 'everyone'],
            replied_user: false,
        })
    })

    test('a reply to yourself without a ping stays without one', () => {
        const own: Message = { ...original, author }
        expect(allowedMentionsForEdit(reply([]), own)?.replied_user).toBe(false)
    })

    test('a reply that pinged sends nothing, so it keeps pinging', () => {
        expect(allowedMentionsForEdit(reply([other]), original)).toBeUndefined()
    })

    test('a reply to a message that is not loaded sends nothing', () => {
        expect(allowedMentionsForEdit(reply([]), undefined)).toBeUndefined()
        expect(allowedMentionsForEdit(reply([]), null)).toBeUndefined()
    })

    test('other messages send nothing', () => {
        const message = { ...reply([]), type: MessageType.DEFAULT }
        expect(allowedMentionsForEdit(message, original)).toBeUndefined()
    })
})
