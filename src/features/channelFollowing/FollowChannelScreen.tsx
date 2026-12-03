import { useNavigation, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ApiError } from '../../core/api/rest'
import { WebhookErrorCode } from '../../core/discord/webhooks'
import { logger } from '../../core/log'
import { useSession, useSessionStore } from '../../core/react'
import { GuildIcon } from '../../design/components/avatars/GuildIcon'
import { Button } from '../../design/components/buttons/Button'
import { NavigatorHeader } from '../../design/components/layout/NavigatorHeader'
import { Text } from '../../design/components/Text'
import { Icon } from '../../design/icons/Icon'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { guildsStore } from '../../stores/guilds'
import { followChannel } from '../../stores/webhooks'
import { channelIcon } from '../servers/channelIcon'
import { DestinationList } from '../share/DestinationList'
import { followDestinations, rankDestinations } from '../share/destinations'
import { showFollowSuccess } from './followSuccess'
import type { FollowChannelParams } from './routes'

const log = logger('ChannelFollowing')

/** The server icon beside the header's subtitle, as large as the channel's. */
const SUBTITLE_ICON_SIZE = 16

/** NewChannelFollower's handleFollow errors: too many webhooks in the target, or anything else. */
const followErrorOf = (error: unknown) =>
    t(
        error instanceof ApiError &&
            error.code === WebhookErrorCode.TOO_MANY_WEBHOOKS
            ? 'followChannel.tooManyWebhooks'
            : 'followChannel.failed',
    )

/** The call to action over the list: NewChannelFollower's heading, subhead and webhook hint. */
function Intro() {
    return (
        <View style={styles.intro}>
            <Text variant="heading-lg/semibold" style={styles.centred}>
                {t('followChannel.title')}
            </Text>
            <Text
                variant="text-sm/medium"
                color="TEXT_MUTED"
                style={styles.centred}
            >
                {`${t('followChannel.description')} ${t('followChannel.hint')}`}
            </Text>
        </View>
    )
}

/** The source channel and its server, laid out like a Notifications tab result's header. */
function Header({ channelId }: { channelId: string }) {
    const navigation = useNavigation()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const guild = useSessionStore(guildsStore, state =>
        channel?.guild_id ? state.guilds[channel.guild_id] : undefined,
    )
    return (
        <NavigatorHeader
            title={t('followChannel.follow')}
            subtitle={[channel?.name, guild?.name].filter(Boolean).join(' • ')}
            subtitleIcon={
                <>
                    {guild && (
                        <GuildIcon
                            guild={{
                                id: guild.id,
                                name: guild.name,
                                icon: guild.icon ?? null,
                            }}
                            size={SUBTITLE_ICON_SIZE}
                        />
                    )}
                    {channel && (
                        <Icon
                            name={channelIcon(channel.type)}
                            size="xs"
                            color="TEXT_MUTED"
                        />
                    )}
                </>
            }
            backIcon="XLargeIcon"
            backLabel={t('common.close')}
            onBack={() => navigation.goBack()}
        />
    )
}

/**
 * NewChannelFollower: where an announcement channel's updates go. Ours: the forward screen's searchable list of
 * channels with their server, one picked, instead of the reference's server and channel pickers.
 */
export function FollowChannelScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const { channelId } = useRoute().params as FollowChannelParams
    const [destinations] = useState(() => followDestinations(session))
    const [target, setTarget] = useState<string>()
    // formatResults' pinnedDestinations: the pick as of the last search change, so a tap does not move rows.
    const [pinned, setPinned] = useState<string[]>([])
    const [query, setQuery] = useState('')
    const [following, setFollowing] = useState(false)
    const [error, setError] = useState<string>()
    const follow = async () => {
        if (!target) return
        setFollowing(true)
        setError(undefined)
        try {
            await followChannel(session, channelId, target)
            navigation.goBack()
            showFollowSuccess()
        } catch (failure) {
            log.warn('Could not follow the channel', failure)
            setError(followErrorOf(failure))
            setFollowing(false)
        }
    }
    const selected = target ? [target] : []
    return (
        <View style={styles.container}>
            <Header channelId={channelId} />
            <Intro />
            <DestinationList
                destinations={rankDestinations(destinations, query, pinned)}
                selected={selected}
                full={false}
                query={query}
                onQueryChange={next => {
                    setPinned(selected)
                    setQuery(next)
                }}
                onToggle={setTarget}
                single
            />
            <View style={styles.footer}>
                {error && (
                    <Text
                        variant="text-sm/medium"
                        color="TEXT_FEEDBACK_CRITICAL"
                    >
                        {error}
                    </Text>
                )}
                <Button
                    text={t('followChannel.follow')}
                    size="lg"
                    grow
                    disabled={!target}
                    loading={following}
                    onPress={follow}
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    container: { flex: 1, backgroundColor: theme.colors.BACKGROUND_BASE_LOWER },
    intro: {
        padding: theme.space.PX_16,
        gap: theme.space.PX_8,
    },
    centred: { textAlign: 'center' },
    footer: {
        paddingHorizontal: theme.space.PX_16,
        paddingTop: theme.space.PX_8,
        paddingBottom: runtime.insets.bottom + theme.space.PX_16,
        gap: theme.space.PX_8,
    },
}))
