import * as Clipboard from 'expo-clipboard'
import { Share, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { inviteUrl } from '../../../core/discord/inviteUrl'
import { logger } from '../../../core/log'
import { useSession, useSessionStore } from '../../../core/react'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { Card } from '../../../design/components/layout/Card'
import { ContextMenu } from '../../../design/components/overlays/ContextMenu'
import { Text } from '../../../design/components/Text'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { revokeInvite } from '../../../stores/guildInvites'
import { CountDown } from '../../chat/composer/guard/CountDown'
import { useNameOf } from '../../names/names'
import { channelIcon } from '../../servers/channelIcon'
import { showToast } from '../../toasts'
import type { ContextMenuItemDef } from '../../../design/components/overlays/ContextMenu'
import type { GuildInvite } from '../../../stores/guildInvites'
import type { User } from '../../../stores/users'

const log = logger('ServerSettings')

/** useInviteActions: Share, Copy and Revoke. Revoke has no confirm, as the reference. */
function useInviteActions(
    invite: GuildInvite,
    onRevoked: () => void,
): ContextMenuItemDef[] {
    const session = useSession()
    const url = inviteUrl(invite.code)
    return [
        {
            label: t('serverSettings.invites.share'),
            icon: 'ShareIcon',
            action: () =>
                void Share.share({ message: url }).catch(error =>
                    log.warn('Could not share the invite', error),
                ),
        },
        {
            label: t('serverSettings.invites.copy'),
            icon: 'CopyIcon',
            action: () => {
                Clipboard.setStringAsync(url).catch(error =>
                    log.warn('Could not copy the invite', error),
                )
                showToast({ content: t('chat.copiedToClipboard') })
            },
        },
        {
            label: t('serverSettings.invites.revoke'),
            icon: 'TrashIcon',
            variant: 'destructive',
            action: () =>
                revokeInvite(session, invite.code).then(onRevoked, error => {
                    log.warn('Could not revoke the invite', error)
                    showToast({
                        variant: 'critical',
                        content: t('serverSettings.saveError'),
                    })
                }),
        },
    ]
}

/** InstantInviteDetails: the channel, and the time left while the invite expires. */
function InviteDetails({ invite }: { invite: GuildInvite }) {
    const expires = invite.expires_at ? Date.parse(invite.expires_at) : null
    return (
        <View>
            {invite.channel && (
                <View style={styles.line}>
                    <Icon
                        name={channelIcon(invite.channel.type ?? 0)}
                        size="xs"
                        color="ICON_SUBTLE"
                    />
                    <Text
                        variant="body-md/semibold"
                        color="TEXT_SUBTLE"
                        lineClamp={1}
                    >
                        {invite.channel.name}
                    </Text>
                </View>
            )}
            {expires !== null && (
                <View style={styles.line}>
                    <Icon name="ClockIcon" size="xs" color="ICON_SUBTLE" />
                    <Text variant="body-md/semibold" color="TEXT_SUBTLE">
                        {t('serverSettings.invites.expiresIn')}
                    </Text>
                    <CountDown
                        deadline={expires}
                        color="TEXT_FEEDBACK_POSITIVE"
                    />
                </View>
            )}
        </View>
    )
}

/** InstantInviteCreator: the inviter's avatar, their name over their username. */
function InviteCreator({
    user,
    channelId,
}: {
    user: User
    channelId: string | undefined
}) {
    const guildId = useSessionStore(channelsStore, state =>
        channelId ? state.channels[channelId]?.guild_id : undefined,
    )
    const nameOf = useNameOf(guildId)
    return (
        <View style={styles.creator}>
            <Avatar user={user} size={24} />
            <View style={styles.identity}>
                <Text
                    variant="body-md/semibold"
                    color="TEXT_STRONG"
                    lineClamp={1}
                >
                    {nameOf(user)}
                </Text>
                <Text variant="body-xs/medium" color="TEXT_MUTED" lineClamp={1}>
                    {user.username}
                </Text>
            </View>
        </View>
    )
}

/**
 * InstantInvite: a card of the code with its actions menu, the channel and the time left, then who made it and
 * how often it was used.
 */
export function InviteCard({
    invite,
    onRevoked,
}: {
    invite: GuildInvite
    onRevoked: () => void
}) {
    const items = useInviteActions(invite, onRevoked)
    // InstantInviteUsesLabel: the uses, out of the limit when there is one.
    const uses = invite.max_uses
        ? `${invite.uses}/${invite.max_uses}`
        : String(invite.uses)
    return (
        <Card style={styles.card}>
            <View style={styles.header}>
                <Text
                    variant="body-lg/semibold"
                    color="TEXT_STRONG"
                    tabularNumbers
                >
                    {invite.code}
                </Text>
                <ContextMenu
                    items={items}
                    title={invite.code}
                    triggerOnLongPress={false}
                >
                    {({ open }) => (
                        <IconButton
                            icon="MoreHorizontalIcon"
                            variant="secondary"
                            size="sm"
                            accessibilityLabel={t(
                                'serverSettings.invites.actions',
                            )}
                            onPress={open}
                        />
                    )}
                </ContextMenu>
            </View>
            <InviteDetails invite={invite} />
            <View style={styles.footer}>
                <View style={styles.identity}>
                    {invite.inviter && (
                        <InviteCreator
                            user={invite.inviter}
                            channelId={invite.channel?.id}
                        />
                    )}
                </View>
                <Text variant="body-md/semibold" color="TEXT_DEFAULT">
                    {t('serverSettings.invites.uses', { uses })}
                </Text>
            </View>
        </Card>
    )
}

const styles = StyleSheet.create(theme => ({
    card: { gap: theme.space.PX_8 },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    line: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: theme.space.PX_8,
    },
    creator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    identity: { flex: 1 },
}))
