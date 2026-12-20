/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { ChannelFlags } from '../../core/discord/channelFlags'
import { ChannelType } from '../../core/discord/channelType'
import { GuildFeature } from '../../core/discord/guild'
import { Permission } from '../../core/discord/permissions'
import { stubNativeModules } from '../chat/rows/nativeStubs'
import type { Channel } from '../../stores/channels/channels'
import type { Guild } from '../../stores/guilds'

await stubNativeModules()
const { fullChannelIcon, lockedChannelIcon } = await import('./channelIcon')

const VIEW = Permission.VIEW_CHANNEL
const CONNECT = Permission.CONNECT

function guild(everyone: bigint, extra: Partial<Guild> = {}): Guild {
    return {
        id: 'g',
        ownerId: 'owner',
        myRoles: [],
        roles: { g: { permissions: String(everyone) } },
        ...extra,
    } as Guild
}

const hidden = [{ id: 'g', type: 0, allow: '0', deny: String(VIEW) }]

function icon(
    channel: Partial<Channel>,
    g = guild(VIEW | CONNECT),
    options = {},
) {
    return fullChannelIcon(
        { id: 'c', guild_id: 'g', ...channel } as Channel,
        { guild: g, parent: undefined },
        options,
    )
}

describe('fullChannelIcon', () => {
    test('locks a channel @everyone cannot see', () => {
        const type = ChannelType.GUILD_TEXT
        expect(icon({ type })).toBe('TextIcon')
        expect(icon({ type, permission_overwrites: hidden })).toBe(
            'TextLockIcon',
        )
    })

    test('puts the rules book, then NSFW, then spoiler before the lock', () => {
        const type = ChannelType.GUILD_TEXT
        const locked = { type, permission_overwrites: hidden }
        expect(icon(locked, undefined, { rules: true })).toBe('BookCheckIcon')
        expect(icon({ ...locked, nsfw: true })).toBe('TextWarningIcon')
        expect(icon({ ...locked, name: 'nsfw-art' })).toBe('TextWarningIcon')
        expect(
            icon({ ...locked, flags: ChannelFlags.IS_SPOILER_CHANNEL }),
        ).toBe('TextSpoilerIcon')
    })

    test('locks voice before NSFW, the user lock before the role lock', () => {
        const type = ChannelType.GUILD_VOICE
        expect(icon({ type, nsfw: true })).toBe('VoiceWarningIcon')
        expect(icon({ type, nsfw: true }, guild(VIEW))).toBe('VoiceLockIcon')
        expect(icon({ type }, guild(VIEW), { locked: true })).toBe('LockIcon')
    })

    test('the verification gate locks voice and stage', () => {
        const gated = guild(VIEW | CONNECT, {
            myPending: true,
            features: [GuildFeature.MEMBER_VERIFICATION_GATE_ENABLED],
        })
        expect(icon({ type: ChannelType.GUILD_STAGE_VOICE }, gated)).toBe(
            'StageLockIcon',
        )
        expect(
            icon(
                {
                    type: ChannelType.GUILD_VOICE,
                    permission_overwrites: hidden,
                },
                gated,
            ),
        ).toBe('LockIcon')
    })

    test('ignoreTraits keeps the plain icon', () => {
        const channel = { type: ChannelType.GUILD_TEXT, nsfw: true }
        expect(icon(channel, undefined, { ignoreTraits: true })).toBe(
            'TextIcon',
        )
    })
})

test('lockedChannelIcon', () => {
    expect(lockedChannelIcon(ChannelType.GUILD_FORUM)).toBe('ForumLockIcon')
    expect(lockedChannelIcon(ChannelType.GUILD_STAGE_VOICE)).toBe(
        'StageLockIcon',
    )
})
