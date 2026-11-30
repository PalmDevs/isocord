import {
    guildBannerUrl,
    guildDiscoverySplashUrl,
    guildIconUrl,
} from '../../../core/discord/cdn'
import { GuildFeature } from '../../../core/discord/guild'
import {
    compareSnowflakes,
    snowflakeTimestamp,
} from '../../../core/discord/snowflake'
import { cdnSize } from '../../../design/components/avatars/avatarUrl'
import { guildAcronym } from '../../../design/components/avatars/guildAcronym'
import { rawColors } from '../../../design/tokens/generated/rawColors'
import { t } from '../../../i18n'
import { roleIcon } from '../author'
import { argb, rgbInt } from '../color'
import { chatLink } from '../links/chatLink'
import type { Invite, InviteRole } from '../../../core/discord/invite'
import type { Guild } from '../../../stores/guilds'
import type { InviteBadge, InviteProfileRow, InviteRoleRow } from './rows'

/** GuildProfileInvite: the icon is fetched at 128. */
const ICON_SIZE = 128
/** GuildProfileInvite: the profile's banner is 400 wide. */
const BANNER_WIDTH = 400
/** GuildProfileInvite: the counts show from this many members, or with anyone online. */
const MIN_MEMBERS_SHOWN = 5
const BRAND_COLOR = /^#[0-9a-f]{6}$/i

/** What buildGuildProfileFromInvite makes of an invite: the server's profile, or its guild without one. */
interface GuildProfile {
    id: string
    name: string
    description: string
    icon?: string | null
    bannerUrl?: string
    memberCount?: number | null
    onlineCount?: number | null
    brandColor?: string
    traits: number
    games: number
    features: string[]
    boosts: number
    tier: number
}

/** buildGuildProfileFromInvite (with buildGuildProfileFromServer). */
function guildProfile(
    invite: Invite,
    guild: NonNullable<Invite['guild']>,
): GuildProfile {
    const { profile } = invite
    const memberCount = profile?.member_count ?? invite.approximate_member_count
    const onlineCount =
        profile?.online_count ?? invite.approximate_presence_count
    if (!profile) {
        return {
            id: guild.id,
            name: guild.name,
            description: guild.description ?? '',
            icon: guild.icon,
            // Departure: the reference looks for this hash among the discovery splashes, where it isn't.
            bannerUrl: guild.banner
                ? guildBannerUrl(guild.id, guild.banner, cdnSize(BANNER_WIDTH))
                : undefined,
            memberCount,
            onlineCount,
            traits: 0,
            games: 0,
            features: guild.features ?? [],
            boosts: guild.premium_subscription_count ?? 0,
            tier: guild.premium_tier ?? 0,
        }
    }
    const brand = profile.brand_color_primary
    const brandColor = brand && BRAND_COLOR.test(brand) ? brand : undefined
    // Departure: the reference only shows a discoverable server's banner. Others have one too, shown here unless
    // the server picked a colour.
    const showBanner =
        profile.features?.includes(GuildFeature.DISCOVERABLE) || !brandColor
    return {
        id: guild.id,
        name: profile.name ?? guild.name,
        description: profile.description ?? '',
        icon: profile.icon_hash,
        bannerUrl:
            showBanner && profile.custom_banner_hash
                ? guildDiscoverySplashUrl(
                      guild.id,
                      profile.custom_banner_hash,
                      cdnSize(BANNER_WIDTH),
                  )
                : undefined,
        memberCount,
        onlineCount,
        brandColor,
        traits: (profile.traits ?? []).filter(trait => trait.label?.trim())
            .length,
        games: profile.game_application_ids?.length ?? 0,
        features: profile.features ?? [],
        boosts: profile.premium_subscription_count ?? 0,
        tier: profile.premium_tier ?? 0,
    }
}

/** GuildProfileInvite: the banner's colour by theme, until the icon's is known. */
const BANNER_DEFAULT = {
    dark: argb(rawColors.PRIMARY_660),
    light: argb(rawColors.PRIMARY_160),
}

/** getGuildBadgeImageSource: the badge of GuildTraits and BadgeCategory, and whether the boosted image applies. */
function badgeOf(profile: GuildProfile): {
    badge?: InviteBadge
    badgePremium?: boolean
} {
    const has = (feature: string) => profile.features.includes(feature)
    const community = has(GuildFeature.COMMUNITY)
    // Staff, verified and verified partnered servers share the verified image.
    const badge: InviteBadge | undefined =
        has(GuildFeature.INTERNAL_EMPLOYEE_ONLY) || has(GuildFeature.VERIFIED)
            ? 'verified'
            : has(GuildFeature.PARTNERED)
              ? 'partnered'
              : community
                ? has(GuildFeature.DISCOVERABLE)
                    ? 'discoverable'
                    : 'community'
                : undefined
    const boosted = profile.boosts > 0 || profile.tier > 0
    return {
        badge,
        badgePremium:
            boosted && (badge === 'community' || badge === 'discoverable'),
    }
}

/** sortInviteRoles: the highest role first. */
const byPosition = (a: InviteRole, b: InviteRole) =>
    a.position === b.position
        ? compareSnowflakes(a.id, b.id)
        : b.position - a.position

function roleRow(role: InviteRole): InviteRoleRow {
    const icon = roleIcon(role)
    return {
        name: role.name,
        color: rgbInt(role.color),
        iconUrl: icon?.emoji ? undefined : icon?.url,
        emoji: icon?.emoji,
    }
}

/** getGuildProfileCTAType: "Go to Server" for a member, "Accept" when the invite grants roles they lack, else "Join". */
function buttonOf(invite: Invite, member: Guild | undefined): string {
    if (!member) return t('chat.invite.join')
    const missingRoles = invite.roles?.some(
        role => !member.myRoles.includes(role.id),
    )
    return t(missingRoles ? 'chat.invite.accept' : 'chat.invite.goToServer')
}

/** createGuildProfileInvite: the card of an invite to a server, from its profile. */
export function inviteProfileRow(
    code: string,
    invite: Invite & { guild: NonNullable<Invite['guild']> },
    member: Guild | undefined,
): InviteProfileRow {
    const profile = guildProfile(invite, invite.guild)
    const { memberCount, onlineCount } = profile
    const showCounts =
        (memberCount != null && memberCount >= MIN_MEMBERS_SHOWN) ||
        (onlineCount != null && onlineCount > 0)
    const roles = [...(invite.roles ?? [])].sort(byPosition)
    return {
        title: profile.name,
        thumbnailUrl: profile.icon
            ? guildIconUrl(profile.id, profile.icon, ICON_SIZE)
            : undefined,
        thumbnailText: profile.icon ? undefined : guildAcronym(profile.name),
        splashUrl: profile.bannerUrl,
        bannerColor: profile.brandColor ? argb(profile.brandColor) : undefined,
        bannerDefault: BANNER_DEFAULT,
        ...badgeOf(profile),
        online:
            showCounts && onlineCount != null
                ? t('guildActions.onlineCount', {
                      count: onlineCount.toLocaleString(),
                  })
                : undefined,
        members:
            showCounts && memberCount != null
                ? t(
                      memberCount === 1
                          ? 'servers.header.members.one'
                          : 'servers.header.members.other',
                      { count: memberCount.toLocaleString() },
                  )
                : undefined,
        established: t('chat.invite.established', {
            createdAtDate: new Date(
                snowflakeTimestamp(profile.id),
            ).toLocaleDateString(undefined, {
                year: 'numeric',
                month: 'short',
            }),
        }),
        body: profile.description || undefined,
        overflow: profile.traits > 0 || profile.games > 0,
        rolesHeading:
            roles.length > 0 ? t('chat.invite.rolesGranted') : undefined,
        roles: roles.length > 0 ? roles.map(roleRow) : undefined,
        button: buttonOf(invite, member),
        url: chatLink.inviteEmbed(code),
    }
}
