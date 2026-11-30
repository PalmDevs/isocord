/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from './nativeStubs'
import type { Message } from '../../../stores/readStates'
import type { InviteEmbedSources } from './inviteEmbed'

await stubNativeModules()
const { inviteEmbedRows } = await import('./inviteEmbed')
const { parseMarkdown } = await import('./markdown')

const requested = (content: string) => {
    const codes: string[] = []
    const sources: InviteEmbedSources = {
        invite: () => undefined,
        request: code => void codes.push(code),
        guild: () => undefined,
        name: () => '',
        userId: 'me',
        premium: () => false,
    }
    const message = { content, author: { id: 'other' } } as Message
    inviteEmbedRows(message, parseMarkdown(content), sources)
    return codes
}

test('invites of every form are found once each', () => {
    expect(requested('https://discord.gg/abc')).toEqual(['abc'])
    expect(requested('https://www.discord.com/invite/abc')).toEqual(['abc'])
    expect(requested('join discord.gg/abc now')).toEqual(['abc'])
    expect(requested('discord.com/invite/abc')).toEqual(['abc'])
    expect(requested('https://discord.gg/abc and discord.gg/abc')).toEqual([
        'abc',
    ])
})

test('not inside code or a longer link', () => {
    expect(requested('`discord.gg/abc`')).toEqual([])
    expect(requested('xdiscord.gg/abc')).toEqual([])
})

test('a resolving invite draws nothing', () => {
    const sources = {
        invite: () => ({ state: 'resolving' }),
        request() {},
        guild: () => undefined,
        name: () => '',
        userId: 'me',
        premium: () => false,
    } as unknown as InviteEmbedSources
    const message = {
        content: 'https://discord.gg/abc',
        author: { id: 'other' },
    } as Message
    expect(
        inviteEmbedRows(message, parseMarkdown(message.content ?? ''), sources),
    ).toBeUndefined()
})
