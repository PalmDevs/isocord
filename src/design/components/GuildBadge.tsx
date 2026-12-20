import { Image } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import {
    guildBadgeCategory,
    isPremiumGuild,
} from '../../core/discord/guildBadge'
import { t } from '../../i18n'
import { guildBadgeImage } from '../../native/IsocordConstants'
import { Icon, iconSize } from '../icons/Icon'
import type { ImageStyle, StyleProp } from 'react-native'
import type { GuildBadgeCategory } from '../../core/discord/guildBadge'
import type { IconSize } from '../icons/Icon'

/** GuildBadgeImageSource.resolveImageSource: the boosted image, else the theme's one. */
function badgeImage(
    category: Exclude<GuildBadgeCategory, 'discoverable'>,
    premium: boolean,
    dark: boolean,
): string {
    switch (category) {
        case 'partnered':
            return guildBadgeImage.partnered
        case 'community':
            if (premium) return guildBadgeImage.communityPremium
            return dark
                ? guildBadgeImage.communityDark
                : guildBadgeImage.communityLight
        default:
            return guildBadgeImage.verified
    }
}

/** GuildBadgeV2: the badge of a server's traits. A discoverable server's is the two-tone web badge. */
export function GuildBadge({
    features,
    boosts,
    tier,
    size = 'md',
    style,
}: {
    features: readonly string[]
    boosts?: number
    tier?: number
    size?: IconSize
    style?: StyleProp<ImageStyle>
}) {
    const { theme } = useUnistyles()
    const category = guildBadgeCategory(features)
    if (!category) return null
    if (category === 'discoverable')
        return (
            <Icon
                name="ExperimentalWebBadgeIcon"
                size={size}
                color="BADGE_INVERTED_BACKGROUND"
                secondaryColor="BADGE_INVERTED_TEXT"
                style={style}
            />
        )
    const uri = badgeImage(category, isPremiumGuild(boosts, tier), theme.isDark)
    return (
        <Image
            source={{ uri }}
            fadeDuration={0}
            style={[styles.image(iconSize(size)), style]}
        />
    )
}

/** getBadgeTooltip: what tapping a server's badge says (its subtitle, else its title). */
export function guildBadgeTooltip(category: GuildBadgeCategory): string {
    switch (category) {
        case 'staff':
            return t('guildBadge.staff')
        case 'verified':
            return t('guildBadge.verified')
        case 'partnered':
            return t('guildBadge.partnered')
        case 'verifiedAndPartnered':
            return t('guildBadge.verifiedAndPartnered')
        case 'community':
            return t('guildActions.communityServer')
        case 'discoverable':
            return t('guildBadge.discoverableServer')
    }
}

const styles = StyleSheet.create({
    image: (size: number) => ({ width: size, height: size }),
})
