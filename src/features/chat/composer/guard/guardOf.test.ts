/// <reference types="bun" />
import { describe, expect, test } from 'bun:test'
import { ChannelType } from '../../../../core/discord/channelType'
import {
    GuildFeature,
    GuildMemberFlags,
    VerificationLevel,
} from '../../../../core/discord/guild'
import { Permission } from '../../../../core/discord/permissions'
import {
    snowflakeFromTimestamp,
    snowflakeTimestamp,
} from '../../../../core/discord/snowflake'
import { formatCountDown } from './formatCountDown'
import { guardOf } from './guardOf'
import type { Guild } from '../../../../stores/guilds'
import type { User } from '../../../../stores/users'
import type { GuardInput } from './guardOf'

const NOW = Date.parse('2026-12-01T12:00:00Z')
const MINUTE = 60_000
const at = (offset: number) => new Date(NOW + offset).toISOString()

const guild = (changes: Partial<Guild> = {}): Guild => ({
    id: 'g',
    name: 'guild',
    icon: null,
    banner: null,
    ownerId: 'owner',
    memberCount: 1,
    joinedAt: at(-1000 * MINUTE),
    roles: {},
    myRoles: [],
    version: 0,
    ...changes,
})
const user = (changes: Partial<User> = {}): User => ({
    id: snowflakeFromTimestamp(NOW - 1000 * MINUTE),
    username: 'me',
    avatar: null,
    email: 'set',
    verified: true,
    phone: null,
    ...changes,
})
const guard = (changes: Partial<GuardInput> = {}) =>
    guardOf({
        channel: { id: 'c', type: ChannelType.GUILD_TEXT, guild_id: 'g' },
        recipient: undefined,
        recipientBlocked: false,
        guild: guild(),
        me: user(),
        permissions: 0n,
        canSend: true,
        thread: false,
        now: NOW,
        ...changes,
    })

describe('direct messages', () => {
    const dm = { id: 'd', type: ChannelType.DM, recipient_ids: ['u'] }
    const recipient = user({ id: 'u' })
    test('a plain DM has no guard', () =>
        expect(guard({ channel: dm, recipient })).toBeUndefined())
    test('a blocked user', () =>
        expect(
            guard({ channel: dm, recipient, recipientBlocked: true }),
        ).toEqual({ kind: 'blocked', userId: 'u' }))
    test("Discord's own DM comes before a block", () =>
        expect(
            guard({
                channel: dm,
                recipient: { ...recipient, system: true },
                recipientBlocked: true,
            }),
        ).toEqual({ kind: 'systemDm' }))
    test('a group DM has none', () =>
        expect(
            guard({
                channel: { id: 'd', type: ChannelType.GROUP_DM },
                guild: undefined,
            }),
        ).toBeUndefined())
})

describe('read-only channels', () => {
    test('a channel the user can send in has no guard', () =>
        expect(guard()).toBeUndefined())
    test('a read-only channel', () =>
        expect(guard({ canSend: false })).toEqual({ kind: 'readonly' }))
    test('one that takes threads', () =>
        expect(
            guard({
                canSend: false,
                permissions:
                    Permission.CREATE_PUBLIC_THREADS |
                    Permission.READ_MESSAGE_HISTORY,
            }),
        ).toEqual({ kind: 'threadsOnly' }))
    test('a voice channel takes none, whatever the permission', () =>
        expect(
            guard({
                channel: {
                    id: 'v',
                    type: ChannelType.GUILD_VOICE,
                    guild_id: 'g',
                },
                canSend: false,
                permissions: ~0n,
            }),
        ).toEqual({ kind: 'readonly' }))
    test('a read-only announcement channel offers to follow it', () =>
        expect(
            guard({
                channel: {
                    id: 'a',
                    type: ChannelType.GUILD_ANNOUNCEMENT,
                    guild_id: 'g',
                },
                canSend: false,
            }),
        ).toEqual({ kind: 'followAnnouncement' }))
    test('a read-only thread keeps its input', () =>
        expect(guard({ canSend: false, thread: true })).toBeUndefined())
    test('a channel whose server is not loaded keeps its input', () =>
        expect(guard({ canSend: false, guild: undefined })).toBeUndefined())
})

describe('lurking', () => {
    test('a previewed server asks to join, before any other guard', () =>
        expect(
            guard({
                guild: guild({ lurking: true, myPending: true }),
                canSend: false,
            }),
        ).toEqual({ kind: 'lurking', announcement: false }))
    test('an announcement channel offers to follow it too', () =>
        expect(
            guard({
                channel: {
                    id: 'a',
                    type: ChannelType.GUILD_ANNOUNCEMENT,
                    guild_id: 'g',
                },
                guild: guild({ lurking: true }),
            }),
        ).toEqual({ kind: 'lurking', announcement: true }))
})

describe('members', () => {
    test('a timeout, in threads too, until it ends', () => {
        const timedOut = guild({ myTimeoutUntil: at(MINUTE) })
        const expected = { kind: 'timedOut', deadline: NOW + MINUTE } as const
        expect(guard({ guild: timedOut })).toEqual(expected)
        expect(guard({ guild: timedOut, thread: true })).toEqual(expected)
        expect(guard({ guild: timedOut, now: NOW + MINUTE })).toBeUndefined()
    })
    test('screening only counts where the server has it', () => {
        expect(guard({ guild: guild({ myPending: true }) })).toBeUndefined()
        const features = [GuildFeature.MEMBER_VERIFICATION_GATE_ENABLED]
        expect(guard({ guild: guild({ myPending: true, features }) })).toEqual({
            kind: 'pendingMember',
        })
    })
    test('an AutoMod quarantine names the tag only when it is alone', () => {
        const tag = GuildMemberFlags.AUTOMOD_QUARANTINED_SERVER_TAG
        const bio = GuildMemberFlags.AUTOMOD_QUARANTINED_BIO
        const of = (myMemberFlags: number) =>
            guard({ guild: guild({ myMemberFlags }) })
        expect(of(tag)).toEqual({ kind: 'quarantined', tag: true })
        expect(of(tag | bio)).toEqual({ kind: 'quarantined', tag: false })
        expect(of(GuildMemberFlags.COMPLETED_ONBOARDING)).toBeUndefined()
    })
})

describe('verification', () => {
    const strict = (level: number, changes: Partial<Guild> = {}) =>
        guild({ verificationLevel: level, ...changes })
    const { LOW, MEDIUM, HIGH, VERY_HIGH } = VerificationLevel
    test('an unknown level asks for nothing', () =>
        expect(
            guard({ me: user({ email: null, verified: false }) }),
        ).toBeUndefined())
    test('claimed, phone and email, in that order', () => {
        const me = user({ email: null, verified: false })
        expect(guard({ guild: strict(VERY_HIGH), me })?.kind).toBe('claim')
        const claimed = user({ verified: false })
        expect(guard({ guild: strict(VERY_HIGH), me: claimed })?.kind).toBe(
            'phone',
        )
        expect(guard({ guild: strict(LOW), me: claimed })?.kind).toBe('email')
    })
    test('ages, until they are reached', () => {
        const joined = strict(HIGH, { joinedAt: at(-4 * MINUTE) })
        const deadline = NOW + 6 * MINUTE
        expect(guard({ guild: joined })).toEqual({
            kind: 'newMember',
            deadline,
        })
        expect(guard({ guild: joined, now: deadline })).toBeUndefined()
        const id = snowflakeFromTimestamp(NOW - MINUTE)
        expect(guard({ guild: strict(MEDIUM), me: user({ id }) })).toEqual({
            kind: 'newAccount',
            deadline: snowflakeTimestamp(id) + 5 * MINUTE,
        })
    })
    test('a phone, a role, a bypass or owning the server asks for nothing', () => {
        const me = user({ verified: false })
        const none = (g: Guild, who = me) =>
            expect(guard({ guild: g, me: who })).toBeUndefined()
        none(strict(VERY_HIGH), user({ verified: false, phone: 'set' }))
        none(strict(VERY_HIGH, { myRoles: ['r'] }))
        none(strict(VERY_HIGH, { ownerId: me.id }))
        none(
            strict(VERY_HIGH, {
                myMemberFlags: GuildMemberFlags.BYPASSES_VERIFICATION,
            }),
        )
    })
    test('fields the user object did not carry fail nothing', () =>
        expect(
            guard({
                guild: strict(VERY_HIGH),
                me: user({
                    email: undefined,
                    verified: undefined,
                    phone: undefined,
                }),
            }),
        ).toBeUndefined())
})

test('the countdown drops the days when there are none', () => {
    expect(formatCountDown(61_000)).toBe('00:01:01')
    expect(formatCountDown(25 * 3600 * 1000 + 5000)).toBe('01:01:00:05')
    expect(formatCountDown(-1)).toBe('00:00:00')
})
