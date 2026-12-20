/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { ChannelFlags } from '../core/discord/channelFlags'
import { ChannelType } from '../core/discord/channelType'
import { GuildNsfwLevel } from '../core/discord/guild'
import { stubNativeModules } from '../features/chat/rows/nativeStubs'
import type { Channel } from './channels/channels'
import type { ContentGateInput } from './contentGates'
import type { Guild } from './guilds'

await stubNativeModules()
const { contentGateOf } = await import('./contentGates')

const NONE = { nsfwGuilds: {}, spoilerChannels: {} }

const channel = (extra: Partial<Channel> = {}): Channel =>
    ({
        id: 'c',
        guild_id: 'g',
        type: ChannelType.GUILD_TEXT,
        name: 'general',
        ...extra,
    }) as Channel

const gate = (input: Partial<ContentGateInput>) =>
    contentGateOf({
        channel: channel(),
        parent: undefined,
        guild: undefined,
        nsfwAllowed: true,
        agreed: NONE,
        ...input,
    })

describe('contentGateOf', () => {
    test('an ordinary channel has no gate', () => {
        expect(gate({})).toBeUndefined()
    })

    test('a DM is never gated', () => {
        expect(
            gate({ channel: channel({ guild_id: undefined, nsfw: true }) }),
        ).toBeUndefined()
    })

    test('an age-restricted channel is gated until the guild is agreed to', () => {
        const nsfw = channel({ nsfw: true })
        expect(gate({ channel: nsfw })).toEqual({
            kind: 'nsfw',
            guildId: 'g',
            channelId: 'c',
        })
        expect(
            gate({
                channel: nsfw,
                agreed: { ...NONE, nsfwGuilds: { g: true } },
            }),
        ).toBeUndefined()
    })

    test('an underage account stays gated after agreeing', () => {
        expect(
            gate({
                channel: channel({ nsfw: true }),
                nsfwAllowed: false,
                agreed: { ...NONE, nsfwGuilds: { g: true } },
            })?.kind,
        ).toBe('nsfw')
    })

    test('an age-restricted server gates every channel', () => {
        const guild = {
            id: 'g',
            ownerConfiguredContentLevel: GuildNsfwLevel.AGE_RESTRICTED,
        } as Guild
        expect(gate({ guild })?.kind).toBe('nsfw')
    })

    test('a thread of a spoiler channel is gated by its parent', () => {
        const parent = channel({
            id: 'p',
            flags: ChannelFlags.IS_SPOILER_CHANNEL,
        })
        const thread = channel({
            id: 't',
            type: ChannelType.PUBLIC_THREAD,
            parent_id: 'p',
        })
        expect(gate({ channel: thread, parent })).toEqual({
            kind: 'spoiler',
            channelId: 'p',
        })
        expect(
            gate({
                channel: thread,
                parent,
                agreed: { ...NONE, spoilerChannels: { p: true } },
            }),
        ).toBeUndefined()
    })

    test('the age gate comes before the spoiler gate', () => {
        expect(
            gate({
                channel: channel({
                    nsfw: true,
                    flags: ChannelFlags.IS_SPOILER_CHANNEL,
                }),
            })?.kind,
        ).toBe('nsfw')
    })
})
