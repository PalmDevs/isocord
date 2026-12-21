/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { buildGuildList } from './guildList'
import type { Guild } from '../../stores/guilds'

const guild = (id: string, changes: Partial<Guild> = {}): Guild => ({
    id,
    name: id,
    icon: null,
    banner: null,
    ownerId: 'owner',
    memberCount: 1,
    joinedAt: '2026-01-01T00:00:00.000Z',
    roles: {},
    myRoles: [],
    version: 0,
    ...changes,
})

test('previewed servers are left out of the draggable list', () => {
    const guilds = {
        a: guild('a'),
        b: guild('b', { lurking: true }),
    }
    expect(
        buildGuildList([{ guildIds: ['a'] }], guilds).map(item => item.key),
    ).toEqual(['a'])
})
