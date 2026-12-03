import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { InviteCard } from './InviteCard'
import type { GuildInvite } from '../../../stores/guildInvites'

/** The sort key of an invite: its channel's name for a server's list, else its inviter's username. */
const sortKey = (invite: GuildInvite, byChannel: boolean) =>
    (byChannel
        ? invite.channel?.name
        : invite.inviter?.username
    )?.toLowerCase() ?? ''

/**
 * GuildSettingsModalInstantInvites' list, which ChannelSettingsInstantInvites shares: a spinner while loading,
 * the reference's empty state without its illustration, or the cards sorted as the reference sorts them. For a
 * page that already scrolls.
 */
export function InviteList({
    invites,
    byChannel,
    onRevoked,
}: {
    invites: GuildInvite[] | undefined
    /** A server's list sorts by channel, a channel's by inviter. */
    byChannel: boolean
    onRevoked: (code: string) => void
}) {
    if (!invites) return <ActivityIndicator />
    if (invites.length === 0)
        return (
            <View style={styles.empty}>
                <Text variant="heading-md/semibold" color="TEXT_STRONG">
                    {t('serverSettings.invites.emptyTitle')}
                </Text>
                <Text
                    variant="text-sm/medium"
                    color="TEXT_MUTED"
                    style={styles.emptyBody}
                >
                    {t('serverSettings.invites.emptyBody')}
                </Text>
            </View>
        )
    const sorted = [...invites].sort((a, b) =>
        sortKey(a, byChannel).localeCompare(sortKey(b, byChannel)),
    )
    return (
        <View style={styles.cards}>
            {sorted.map(invite => (
                <InviteCard
                    key={invite.code}
                    invite={invite}
                    onRevoked={() => onRevoked(invite.code)}
                />
            ))}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // Closer than the page's own gap: the cards are one list.
    cards: { gap: theme.space.PX_12 },
    empty: {
        paddingTop: theme.space.PX_32,
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    emptyBody: { textAlign: 'center' },
}))
