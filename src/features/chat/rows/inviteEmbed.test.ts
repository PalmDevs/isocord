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

test('invites in list items are found too', () => {
    expect(
        requested(
            'https://discord.gg/abc\n- https://discord.gg/def\n  1. https://discord.gg/ghi',
        ),
    ).toEqual(['abc', 'def', 'ghi'])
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

const profileOf = (features: string[], held?: { lurking?: boolean }) => {
    const sources = {
        invite: () => ({
            state: 'resolved',
            invite: {
                code: 'abc',
                guild: { id: '1', name: 'Server', features },
                channel: { id: '2', type: 0 },
            },
        }),
        request() {},
        guild: () => held && { id: '1', myRoles: [], lurking: held.lurking },
        name: () => '',
        userId: 'me',
        premium: () => false,
    } as unknown as InviteEmbedSources
    const message = {
        content: 'https://discord.gg/abc',
        author: { id: 'other' },
    } as Message
    return inviteEmbedRows(
        message,
        parseMarkdown(message.content ?? ''),
        sources,
    )?.[0]?.profile
}

test('a server that can be previewed offers to, until the user joins', () => {
    expect(profileOf([])?.previewUrl).toBeUndefined()
    expect(profileOf(['PREVIEW_ENABLED'])?.previewUrl).toEndWith(
        'invite-preview/abc',
    )
    expect(
        profileOf(['PREVIEW_ENABLED'], { lurking: true })?.previewUrl,
    ).toEndWith('invite-preview/abc')
    expect(profileOf(['PREVIEW_ENABLED'], {})?.previewUrl).toBeUndefined()
})
