import { guildDiscoverySplashUrl, guildIconUrl } from './cdn'
import { GuildFeature } from './guild'

/** GuildProfileConstants.INVALID_ACCESS_ERROR_CODE: the error of a profile the server keeps private. */
export const GUILD_PROFILE_INVALID_ACCESS = 50001

/** GuildProfileLimits.MAX_TRAITS: the most traits a profile shows. */
export const MAX_GUILD_PROFILE_TRAITS = 5

/** A word the server describes itself with, and its emoji. */
export interface GuildProfileTrait {
    label?: string | null
    emoji_id?: string | null
    emoji_name?: string | null
    emoji_animated?: boolean | null
    position?: number
}

/** How active the server is in a game. */
export interface GuildProfileGameActivity {
    activity_level?: number
    activity_score?: number
}

/**
 * A server's profile (`GET /guilds/{id}/profile`, and the `profile` of an invite), as buildGuildProfileFromServer
 * reads it.
 */
export interface GuildProfile {
    id?: string
    name?: string
    description?: string | null
    icon_hash?: string | null
    custom_banner_hash?: string | null
    member_count?: number | null
    online_count?: number | null
    /** `#rrggbb`. */
    brand_color_primary?: string | null
    traits?: GuildProfileTrait[] | null
    game_application_ids?: string[] | null
    /** By application id. */
    game_activity?: Record<string, GuildProfileGameActivity> | null
    features?: string[] | null
    /** GuildProfileVisibility. */
    visibility?: number
    tag?: string | null
    premium_subscription_count?: number | null
    premium_tier?: number | null
}

const BRAND_COLOR = /^#[0-9a-f]{6}$/i

/** buildGuildProfileFromServer's brandColorPrimary: the colour the server picked, as `#rrggbb`. */
export function guildProfileBrandColor(
    profile: GuildProfile,
): string | undefined {
    const brand = profile.brand_color_primary
    return brand && BRAND_COLOR.test(brand) ? brand : undefined
}

/** getProfilePrimaryColor: the icon is read at this size. */
const ICON_COLOR_SIZE = 64

/** getProfilePrimaryColor: the icon a banner's colour is read from when the server picked none. */
export const guildProfileIconColorUrl = (guildId: string, iconHash: string) =>
    guildIconUrl(guildId, iconHash, ICON_COLOR_SIZE)

/**
 * GuildProfileBackground: the profile's banner image. Departure: the reference only shows a discoverable server's
 * banner. Others have one too, shown here unless the server picked a colour.
 */
export function guildProfileBannerUrl(
    guildId: string,
    profile: GuildProfile,
    size: number,
): string | undefined {
    const shown =
        profile.features?.includes(GuildFeature.DISCOVERABLE) ||
        !guildProfileBrandColor(profile)
    return shown && profile.custom_banner_hash
        ? guildDiscoverySplashUrl(guildId, profile.custom_banner_hash, size)
        : undefined
}
