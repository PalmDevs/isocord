import { Image } from 'expo-image'
import { useEffect } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { applicationIconUrl } from '../../core/discord/cdn'
import { useSession, useSessionStore } from '../../core/react'
import { cdnSize } from '../../design/components/avatars/avatarUrl'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { Text } from '../../design/components/Text'
import { applicationsStore, fetchApplication } from '../../stores/applications'
import { showToast } from '../toasts'
import type { GuildProfile } from '../../core/discord/guildProfile'
import type { Application } from '../../stores/applications'

/** useGuildProfileGames: five icons, then a sixth, or the count of the rest over it. */
const SHOWN_GAMES = 5
/** GameIcon: 32 square. */
const ICON_SIZE = 32

/**
 * useGuildProfileGames: the games, the most active first. Only the ones shown are fetched, so "+N" counts every game
 * the profile names, where the reference counts the ones it knows.
 */
function useProfileGames(profile: GuildProfile) {
    const session = useSession()
    const activity = profile.game_activity ?? {}
    const ids = [...(profile.game_application_ids ?? [])].sort(
        (a, b) =>
            (activity[b]?.activity_score ?? 0) -
            (activity[a]?.activity_score ?? 0),
    )
    const shownIds = ids.slice(0, SHOWN_GAMES + 1)
    const key = shownIds.join()
    // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for `shownIds`.
    useEffect(() => {
        for (const id of shownIds) void fetchApplication(session, id)
    }, [session, key])
    const applications = useSessionStore(
        applicationsStore,
        state => state.applications,
    )
    const games = shownIds
        .map(id => applications[id])
        .filter((game): game is Application => Boolean(game))
    return { games, total: ids.length }
}

/** GameIcon: the game's icon. A tap names it (GuildProfileGames' onPressFallback). */
function GameIcon({ game }: { game: Application }) {
    if (!game.icon) return null
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={game.name}
            onPress={() =>
                showToast({
                    key: `profile-game-${game.id}`,
                    content: game.name,
                })
            }
            style={styles.icon}
        >
            <Image
                source={applicationIconUrl(
                    game.id,
                    game.icon,
                    cdnSize(ICON_SIZE),
                )}
                style={styles.iconImage}
            />
        </RipplePressable>
    )
}

/** GuildProfileGames: one game with its name, or a row of icons ending in the count of the rest. */
export function GuildProfileGames({ profile }: { profile: GuildProfile }) {
    const { games, total } = useProfileGames(profile)
    const [only] = games
    if (!only) return null
    if (total === 1)
        return (
            <View style={styles.row}>
                <GameIcon game={only} />
                <Text
                    variant="body-sm/medium"
                    color="TEXT_SUBTLE"
                    style={styles.name}
                >
                    {only.name}
                </Text>
            </View>
        )
    const last = games[SHOWN_GAMES]
    const rest = total - SHOWN_GAMES
    return (
        <View style={styles.row}>
            {games.slice(0, SHOWN_GAMES).map(game => (
                <GameIcon key={game.id} game={game} />
            ))}
            {last &&
                (rest > 1 ? (
                    <View style={styles.icon}>
                        <GameIcon game={last} />
                        <View pointerEvents="none" style={styles.more}>
                            <Text
                                variant="body-xs/medium"
                                color="TEXT_OVERLAY_LIGHT"
                            >
                                {`+${rest}`}
                            </Text>
                        </View>
                    </View>
                ) : (
                    <GameIcon game={last} />
                ))}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    name: { flex: 1 },
    icon: {
        width: ICON_SIZE,
        height: ICON_SIZE,
        borderRadius: theme.radii.xs,
        overflow: 'hidden',
    },
    iconImage: {
        width: ICON_SIZE,
        height: ICON_SIZE,
        borderRadius: theme.radii.xs,
        borderWidth: 1,
        borderColor: theme.colors.BORDER_STRONG,
    },
    more: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radii.xs,
        backgroundColor: theme.colors.BACKGROUND_SCRIM,
    },
}))
