import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { guildBadgeCategory } from '../../core/discord/guildBadge'
import { snowflakeTimestamp } from '../../core/discord/snowflake'
import { formatEstablishedDate } from '../../core/format'
import { useSession, useSessionStore } from '../../core/react'
import { GuildIcon } from '../../design/components/avatars/GuildIcon'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import {
    GuildBadge,
    guildBadgeTooltip,
} from '../../design/components/GuildBadge'
import { Text } from '../../design/components/Text'
import { useSurfaceColor } from '../../design/surfaceTint'
import { t } from '../../i18n'
import { guildsStore } from '../../stores/guilds'
import { MemberCount } from '../servers/guildActions/header/GuildHeaderMeta'
import { showToast } from '../toasts'
import { goToServer } from './GuildProfileCTA'
import type { ReactNode } from 'react'
import type { GuildProfile } from '../../core/discord/guildProfile'

/** GuildIconSizes.XXLARGE. */
const ICON_SIZE = 80
/** GuildProfileHeader avatarBackground: the icon's frame, a third of it rounded. */
const ICON_FRAME = 86
/** GuildProfileHeader: the icon reaches this far up into the banner. */
const ICON_OVERLAP = 32

/** GuildProfileHeader's layout: `icon` in a frame over the banner's edge, then `children`. */
export function ProfileHeaderFrame({
    icon,
    children,
}: {
    icon: ReactNode
    children?: ReactNode
}) {
    const { theme } = useUnistyles()
    const frame = useSurfaceColor(theme.colors.MOBILE_ACTIONSHEET_BACKGROUND)
    return (
        <View style={styles.header}>
            <View style={styles.iconFrame(frame)}>{icon}</View>
            {children}
        </View>
    )
}

/** GuildProfileHeader's badge: a tap shows what it means (getBadgeTooltip). */
function ProfileBadge({ profile }: { profile: GuildProfile }) {
    const features = profile.features ?? []
    const category = guildBadgeCategory(features)
    if (!category) return null
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={guildBadgeTooltip(category)}
            onPress={() =>
                showToast({
                    key: 'guild-badge-tooltip',
                    content: guildBadgeTooltip(category),
                })
            }
        >
            <GuildBadge
                features={features}
                boosts={profile.premium_subscription_count ?? 0}
                tier={profile.premium_tier ?? 0}
            />
        </RipplePressable>
    )
}

/**
 * GuildProfileHeader: the icon over the banner's edge, the name with the server's badge, the online and member
 * counts, and when the server was created. The name of a server the user is in goes to it.
 */
export function GuildProfileHeader({
    guildId,
    profile,
}: {
    guildId: string
    profile: GuildProfile
}) {
    const session = useSession()
    const isMember = useSessionStore(guildsStore, state =>
        Boolean(state.guilds[guildId]),
    )
    const name = profile.name ?? ''
    return (
        <ProfileHeaderFrame
            icon={
                <GuildIcon
                    guild={{
                        id: guildId,
                        name,
                        icon: profile.icon_hash ?? null,
                    }}
                    size={ICON_SIZE}
                    radius={ICON_SIZE / 3}
                />
            }
        >
            <View style={styles.nameRow}>
                <RipplePressable
                    disabled={!isMember}
                    onPress={() => goToServer(session, guildId)}
                    style={styles.name}
                >
                    <Text
                        accessibilityRole="header"
                        variant="heading-xl/semibold"
                        color="MOBILE_TEXT_HEADING_PRIMARY"
                        lineClamp={1}
                    >
                        {name}
                    </Text>
                </RipplePressable>
                <ProfileBadge profile={profile} />
            </View>
            <View style={styles.counts}>
                {profile.online_count != null && (
                    <MemberCount online count={profile.online_count} />
                )}
                {profile.member_count != null && (
                    <MemberCount online={false} count={profile.member_count} />
                )}
            </View>
            <Text variant="body-md/medium" color="TEXT_MUTED">
                {t('chat.invite.established', {
                    createdAtDate: formatEstablishedDate(
                        snowflakeTimestamp(guildId),
                    ),
                })}
            </Text>
        </ProfileHeaderFrame>
    )
}

const styles = StyleSheet.create(theme => ({
    header: {
        paddingHorizontal: theme.space.PX_16,
        marginTop: -ICON_OVERLAP,
        gap: theme.space.PX_4,
    },
    iconFrame: (backgroundColor: string) => ({
        width: ICON_FRAME,
        height: ICON_FRAME,
        borderRadius: ICON_FRAME / 3,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor,
    }),
    nameRow: {
        marginTop: theme.space.PX_4,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    name: { flexShrink: 1 },
    counts: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: theme.space.PX_8,
    },
}))
