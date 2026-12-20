import { Image } from 'expo-image'
import { PixelRatio, useWindowDimensions, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { guildProfileBannerUrl } from '../../core/discord/guildProfile'
import { darkenColor } from '../../design/colors'
import { Text } from '../../design/components/Text'
import { GuildProfileGames } from './GuildProfileGames'
import { GuildProfileHeader } from './GuildProfileHeader'
import { GuildProfileTraits } from './GuildProfileTraits'
import { useProfilePrimaryColor } from './profileColor'
import type { GuildProfile } from '../../core/discord/guildProfile'

/** GuildProfileView: the banner is 140 tall. */
const BANNER_HEIGHT = 140
/** getBackgroundForProfile: the gradient's end is the colour brightened (dark theme) or darkened by this. */
const GRADIENT_SHIFT = 0.8

/** getBackgroundForProfile: the banner as a diagonal gradient of the profile's colour, BACKGROUND_BASE_LOWEST until known. */
export function ProfileGradient({ color }: { color?: string }) {
    const { theme } = useUnistyles()
    const start = color ?? theme.colors.BACKGROUND_BASE_LOWEST
    const end = darkenColor(
        start,
        theme.isDark ? -GRADIENT_SHIFT : GRADIENT_SHIFT,
    )
    return <View style={styles.gradient(start, end)} />
}

/** GuildProfileBackground: the profile's banner image, else its gradient. */
function ProfileBanner({
    guildId,
    profile,
}: {
    guildId: string
    profile: GuildProfile
}) {
    const { width } = useWindowDimensions()
    const color = useProfilePrimaryColor(guildId, profile)
    const url = guildProfileBannerUrl(
        guildId,
        profile,
        PixelRatio.getPixelSizeForLayoutSize(width),
    )
    if (!url) return <ProfileGradient color={color} />
    return (
        <Image
            source={url}
            contentFit="cover"
            cachePolicy="memory-disk"
            style={styles.banner}
        />
    )
}

/** GuildProfileView: banner, header, description, games and traits. */
export function GuildProfileView({
    guildId,
    profile,
}: {
    guildId: string
    profile: GuildProfile
}) {
    return (
        <View>
            <ProfileBanner guildId={guildId} profile={profile} />
            <GuildProfileHeader guildId={guildId} profile={profile} />
            <View style={styles.body}>
                {Boolean(profile.description) && (
                    <Text variant="text-md/medium" color="TEXT_SUBTLE">
                        {profile.description}
                    </Text>
                )}
                <GuildProfileGames profile={profile} />
                <GuildProfileTraits profile={profile} />
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    banner: { height: BANNER_HEIGHT, width: '100%' },
    gradient: (start: string, end: string) => ({
        height: BANNER_HEIGHT,
        width: '100%',
        // TODO: experimental_backgroundImage is experimental in RN 0.88
        experimental_backgroundImage: `linear-gradient(to top right, ${start}, ${end})`,
    }),
    body: {
        marginTop: theme.space.PX_12,
        paddingHorizontal: theme.space.PX_16,
        gap: theme.space.PX_16,
    },
}))
