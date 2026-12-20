import { Image, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Text } from '../../../../design/components/Text'
import { Icon, iconSize } from '../../../../design/icons/Icon'
import { t } from '../../../../i18n'
import { guildBadgeImage } from '../../../../native/IsocordConstants'
import { showToast } from '../../../toasts'

const DOT_SIZE = 8

/**
 * GuildActionSheetHeader's community pill: the web badge and "Discoverable Server" on a public server, else the
 * community badge. A tap says who can join.
 */
function CommunityPill({ discoverable }: { discoverable: boolean }) {
    return (
        <RipplePressable
            accessibilityRole="button"
            onPress={() =>
                showToast({
                    key: 'SERVER_BADGE_DESCRIPTION_INVITE_ONLY',
                    content: t(
                        discoverable
                            ? 'guildActions.publicServer'
                            : 'guildActions.inviteOnlyServer',
                    ),
                    icon: discoverable ? 'ExperimentalWebIcon' : undefined,
                })
            }
            style={styles.pill}
        >
            {discoverable ? (
                <Icon
                    name="ExperimentalWebBadgeIcon"
                    size="xs"
                    color="BADGE_INVERTED_BACKGROUND"
                    secondaryColor="BADGE_INVERTED_TEXT"
                />
            ) : (
                <Image
                    source={{ uri: guildBadgeImage.communityDark }}
                    fadeDuration={0}
                    style={styles.pillIcon}
                />
            )}
            <Text variant="body-xs/medium" color="TEXT_DEFAULT">
                {t(
                    discoverable
                        ? 'guildBadge.discoverableServer'
                        : 'guildActions.communityServer',
                )}
            </Text>
        </RipplePressable>
    )
}

/** Boost pill showing boost count and tier when the server has boosts. */
function BoostPill({ count, tier }: { count: number; tier: number }) {
    const label =
        count > 0
            ? t(
                  count === 1
                      ? 'guildActions.boosts.one'
                      : 'guildActions.boosts.other',
                  {
                      count,
                  },
              )
            : t('guildActions.boostTier', { tier })
    return (
        <View style={styles.pill}>
            <Icon
                name="BoostGemIcon"
                size="xxs"
                color="PREMIUM_NITRO_PINK_TEXT"
            />
            <Text variant="body-xs/medium" color="TEXT_DEFAULT">
                {label}
            </Text>
        </View>
    )
}

/** GuildActionSheetMemberCount: online or total member count with a status dot. */
export function MemberCount({
    online,
    count,
}: {
    online: boolean
    count: number
}) {
    const label = online
        ? t('guildActions.onlineCount', { count: count.toLocaleString() })
        : t(
              count === 1
                  ? 'servers.header.members.one'
                  : 'servers.header.members.other',
              { count: count.toLocaleString() },
          )
    return (
        <View style={styles.count}>
            <View
                style={[
                    styles.dot,
                    online ? styles.onlineDot : styles.totalDot,
                ]}
            />
            <Text variant="body-sm/medium" color="TEXT_MUTED" lineClamp={1}>
                {label}
            </Text>
        </View>
    )
}

/** Community and boost pills with the online and total member counts. */
export function GuildHeaderMeta({
    isCommunity,
    isDiscoverable,
    memberCount,
    onlineCount,
    boostCount,
    boostTier,
}: {
    isCommunity: boolean
    isDiscoverable: boolean
    memberCount: number
    onlineCount?: number
    boostCount: number
    boostTier: number
}) {
    const hasBoosts = boostCount > 0 || boostTier > 0
    if (!isCommunity && memberCount <= 0 && onlineCount == null && !hasBoosts)
        return null
    return (
        <View style={styles.meta}>
            {isCommunity && <CommunityPill discoverable={isDiscoverable} />}
            {hasBoosts && <BoostPill count={boostCount} tier={boostTier} />}
            <View style={styles.counts}>
                {onlineCount != null && (
                    <MemberCount online count={onlineCount} />
                )}
                {memberCount > 0 && (
                    <MemberCount online={false} count={memberCount} />
                )}
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    meta: {
        marginTop: theme.space.PX_12,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: theme.space.PX_12,
    },
    pillIcon: { width: iconSize('xs'), height: iconSize('xs') },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_6,
        paddingVertical: theme.space.PX_4,
        paddingHorizontal: theme.space.PX_8,
        borderRadius: theme.radii.round,
        backgroundColor: theme.colors.BACKGROUND_MOD_STRONG,
    },
    counts: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: theme.space.PX_12,
    },
    count: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_6,
    },
    dot: {
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: theme.radii.round,
    },
    onlineDot: { backgroundColor: theme.colors.TEXT_STATUS_ONLINE },
    totalDot: { backgroundColor: theme.colors.TEXT_STATUS_OFFLINE },
}))
