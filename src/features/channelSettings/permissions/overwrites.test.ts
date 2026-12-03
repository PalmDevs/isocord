import { describe, expect, test } from 'bun:test'
import { ChannelType } from '../../../core/discord/channelType'
import { OverwriteType, Permission } from '../../../core/discord/permissions'
import { channelPermissionSpec } from './channelPermissionSpec'
import {
    everyoneAccess,
    grantAccess,
    isPrivateChannel,
    newPrivateOverwrites,
    OverrideState,
    stateOf,
    withState,
} from './overwrites'

const VIEW = Permission.VIEW_CHANNEL
const CONNECT = Permission.CONNECT
const overwrite = (id: string, allow: bigint, deny: bigint) => ({
    id,
    type: OverwriteType.ROLE,
    allow: String(allow),
    deny: String(deny),
})

describe('override states', () => {
    test('reads and sets each state', () => {
        const base = overwrite('r', VIEW, Permission.SEND_MESSAGES)
        expect(stateOf(base, VIEW)).toBe(OverrideState.ALLOW)
        expect(stateOf(base, Permission.SEND_MESSAGES)).toBe(OverrideState.DENY)
        expect(stateOf(base, CONNECT)).toBe(OverrideState.PASSTHROUGH)
        const denied = withState(base, VIEW, OverrideState.DENY)
        expect(denied.allow).toBe('0')
        expect(BigInt(denied.deny)).toBe(Permission.SEND_MESSAGES | VIEW)
        expect(withState(denied, VIEW, OverrideState.PASSTHROUGH).deny).toBe(
            String(Permission.SEND_MESSAGES),
        )
    })
})

describe('private channels', () => {
    const voice = {
        type: ChannelType.GUILD_VOICE,
        guild_id: 'g',
        permission_overwrites: [overwrite('g', 0n, VIEW)],
    }

    test('a voice channel needs Connect denied too', () => {
        expect(isPrivateChannel(voice)).toBe(false)
        expect(
            isPrivateChannel({
                ...voice,
                permission_overwrites: [everyoneAccess(voice, true)],
            }),
        ).toBe(true)
    })

    test('making a channel public clears the access bits only', () => {
        const text = {
            type: ChannelType.GUILD_TEXT,
            guild_id: 'g',
            permission_overwrites: [
                overwrite('g', 0n, VIEW | Permission.SEND_MESSAGES),
            ],
        }
        expect(everyoneAccess(text, false).deny).toBe(
            String(Permission.SEND_MESSAGES),
        )
    })

    test('granting access keeps the other bits', () => {
        const text = {
            type: ChannelType.GUILD_TEXT,
            permission_overwrites: [overwrite('r', 0n, VIEW | CONNECT)],
        }
        const granted = grantAccess(text, 'r', OverwriteType.ROLE)
        expect(granted.allow).toBe(String(VIEW))
        expect(granted.deny).toBe(String(CONNECT))
    })
})

describe('channel permission spec', () => {
    test('every type has a title and description for each permission', () => {
        for (const type of Object.values(ChannelType))
            for (const everyone of [true, false])
                for (const section of channelPermissionSpec(type, everyone)) {
                    expect(section.title).toBeTruthy()
                    for (const item of section.items) {
                        expect(item.title).toBeTruthy()
                        expect(item.description).not.toContain('{')
                    }
                }
    })
})

test('a new private channel denies @everyone and allows the picks', () => {
    const [everyone, role, member] = newPrivateOverwrites(
        'g',
        ChannelType.GUILD_VOICE,
        ['r'],
        ['u'],
    )
    const access = String(Permission.VIEW_CHANNEL | Permission.CONNECT)
    expect(everyone).toMatchObject({ id: 'g', allow: '0', deny: access })
    expect(role).toMatchObject({ id: 'r', allow: access, deny: '0' })
    expect(member).toMatchObject({ id: 'u', type: OverwriteType.MEMBER })
})
