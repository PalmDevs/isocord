/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../../features/chat/rows/nativeStubs'
import type { Invite } from './invite'

await stubNativeModules()
const { inviteBannerUrl } = await import('./invite')

const invite = (
    guild: Partial<NonNullable<Invite['guild']>>,
    custom_banner_hash?: string,
): Invite => ({
    code: 'c',
    guild: { id: 'g', name: 'G', ...guild },
    profile: custom_banner_hash ? { custom_banner_hash } : null,
})
const url = (value: Invite) =>
    inviteBannerUrl(value, 512)?.replace(/^https?:\/\/[^/]+/, '')

test("the invite's own background comes first, then the profile's banner, then the server's", () => {
    expect(url(invite({ splash: 's', banner: 'b' }, 'p'))).toStartWith(
        '/splashes/g/s.',
    )
    expect(url(invite({ banner: 'b' }, 'p'))).toStartWith(
        '/discovery-splashes/g/p.',
    )
    expect(url(invite({ banner: 'b' }))).toStartWith('/banners/g/b.')
})

test('a server without one, or an invite to no server, has none', () => {
    expect(inviteBannerUrl(invite({ splash: null }), 512)).toBeUndefined()
    expect(inviteBannerUrl({ code: 'c' }, 512)).toBeUndefined()
})
