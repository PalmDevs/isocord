import { guildBannerUrl, guildDiscoverySplashUrl, guildSplashUrl } from './cdn'

/** AbortCodes: the JSON error codes the invite embeds name. */
export const InviteErrorCode = {
    USER_BANNED: 40007,
    INVITES_DISABLED: 40069,
    UNDER_MINIMUM_AGE: 20024,
    AGE_GROUP_UNVERIFIED: 20086,
    TOO_MANY_USER_GUILDS: 30001,
    GUILD_AT_CAPACITY: 30019,
    GUILD_JOIN_INVITE_LIMITED_ACCESS: 400002,
    USER_GUILD_JOIN_LARGE_GUILD_UNDERAGE_DISALLOWED: 700000,
} as const

/** Constants MAX_USER_GUILDS and MAX_USER_GUILDS_PREMIUM: the servers an account may join. */
export const MAX_USER_GUILDS = 100
export const MAX_USER_GUILDS_PREMIUM = 200

/** The invite's server: only what the embed reads (GuildRecordUtils.fromInviteGuild). */
export interface InviteGuild {
    id: string
    name: string
    icon?: string | null
    splash?: string | null
    banner?: string | null
    description?: string | null
    features?: string[]
    premium_subscription_count?: number | null
    premium_tier?: number | null
}

/** The invite's channel. */
export interface InviteChannel {
    id: string
    type: number
    name?: string | null
}

/** A role the invite grants (InviteRole): what GuildProfileInvite draws as a pill. */
export interface InviteRole {
    id: string
    name: string
    position: number
    color?: number
    icon?: string | null
    unicode_emoji?: string | null
}

/** The server's profile the invite carries (buildGuildProfileFromServer reads it). */
export interface InviteProfile {
    name?: string
    description?: string | null
    icon_hash?: string | null
    custom_banner_hash?: string | null
    member_count?: number | null
    online_count?: number | null
    /** `#rrggbb`. */
    brand_color_primary?: string | null
    traits?: Array<{ label?: string | null }> | null
    game_application_ids?: string[] | null
    features?: string[] | null
    premium_subscription_count?: number | null
    premium_tier?: number | null
}

/** `GET /invites/{code}` with counts, trimmed to the fields the embed reads. */
export interface Invite {
    code: string
    guild?: InviteGuild
    channel?: InviteChannel | null
    profile?: InviteProfile | null
    approximate_member_count?: number | null
    approximate_presence_count?: number | null
    /** Roles the invite grants. */
    roles?: InviteRole[]
}

/** What `POST /invites/{code}` returns. */
export interface AcceptedInvite extends Invite {
    /** The user must pass the server's membership screening. */
    show_verification_form?: boolean
}

/** Returns the invite's background, else the banner of the server's profile, else the server's. */
export function inviteBannerUrl(
    { guild, profile }: Invite,
    size: number,
): string | undefined {
    if (!guild) return undefined
    if (guild.splash) return guildSplashUrl(guild.id, guild.splash, size)
    if (profile?.custom_banner_hash)
        return guildDiscoverySplashUrl(
            guild.id,
            profile.custom_banner_hash,
            size,
        )
    return guild.banner
        ? guildBannerUrl(guild.id, guild.banner, size)
        : undefined
}
