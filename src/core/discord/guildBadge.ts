import { GuildFeature } from './guild'

/** BadgeCategory: which badge a server shows beside its name. */
export type GuildBadgeCategory =
    | 'staff'
    | 'verified'
    | 'partnered'
    | 'verifiedAndPartnered'
    | 'community'
    | 'discoverable'

/** getBadgeCategory over getGuildTraits. A community server is discoverable when it's public. */
export function guildBadgeCategory(
    features: readonly string[],
): GuildBadgeCategory | undefined {
    const has = (feature: string) => features.includes(feature)
    if (has(GuildFeature.INTERNAL_EMPLOYEE_ONLY)) return 'staff'
    const verified = has(GuildFeature.VERIFIED)
    const partnered = has(GuildFeature.PARTNERED)
    if (verified && partnered) return 'verifiedAndPartnered'
    if (verified) return 'verified'
    if (partnered) return 'partnered'
    if (!has(GuildFeature.COMMUNITY)) return undefined
    return has(GuildFeature.DISCOVERABLE) ? 'discoverable' : 'community'
}

/** isPremiumGuild for a guild record: it has boosts or a boost tier. */
export const isPremiumGuild = (boosts = 0, tier = 0) => boosts > 0 || tier > 0
