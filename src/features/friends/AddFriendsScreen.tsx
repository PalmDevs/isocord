import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { IconButton } from '../../design/components/buttons/IconButton'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { usePendingRequestIds } from '../../stores/relationships'
import { ChannelSettingsScaffold } from '../channelSettings/Scaffold'
import { RequestRow } from './RequestRow'
import { useFriendInvite } from './useFriendInvite'

/** AddFriendsScreen: the requests shown before "View all". */
const MAX_REQUESTS = 3

/** InstantInviteConstants' Share Invite, Copy Link and QR Code. The other apps are in the system share sheet. */
function InviteRow() {
    const { run, pending } = useFriendInvite()
    return (
        <View style={styles.invite}>
            <IconButton
                grow
                size="lg"
                icon="ShareIcon"
                label={t('friends.shareInvite')}
                loading={pending === 'share'}
                onPress={() => void run('share')}
            />
            <IconButton
                grow
                size="lg"
                variant="secondary"
                icon="LinkIcon"
                label={t('chat.linkOptions.copyLink')}
                loading={pending === 'copy'}
                onPress={() => void run('copy')}
            />
            <IconButton
                grow
                size="lg"
                variant="secondary"
                icon="QrCodeIcon"
                label={t('friends.qrCode')}
                loading={pending === 'qr'}
                onPress={() => void run('qr')}
            />
        </View>
    )
}

/** AddFriendsScreen without Find Your Friends and the suggestions. */
export function AddFriendsScreen() {
    const navigation = useNavigation()
    const incoming = usePendingRequestIds(RelationshipType.PENDING_INCOMING)
    const outgoing = usePendingRequestIds(RelationshipType.PENDING_OUTGOING)
    const openRequests = () => navigation.navigate('friendRequests')
    return (
        <ChannelSettingsScaffold title={t('messages.addFriend')}>
            <InviteRow />
            <TableRowGroup hasIcons>
                <TableRow
                    icon={<TableRowIcon name="AtIcon" />}
                    label={t('friends.addByUsername')}
                    arrow
                    onPress={() => navigation.navigate('addByUsername')}
                />
                {(incoming.length > 0 || outgoing.length > 0) && (
                    <TableRow
                        icon={<TableRowIcon name="FriendsIcon" />}
                        label={t('friends.viewRequests')}
                        arrow
                        onPress={openRequests}
                    />
                )}
            </TableRowGroup>
            {incoming.length > 0 && (
                <TableRowGroup title={t('friends.incoming')} hasIcons>
                    {incoming.slice(0, MAX_REQUESTS).map(id => (
                        <RequestRow
                            key={id}
                            userId={id}
                            type={RelationshipType.PENDING_INCOMING}
                        />
                    ))}
                    {incoming.length > MAX_REQUESTS && (
                        <TableRow
                            label={t('search.viewAll')}
                            arrow
                            onPress={openRequests}
                        />
                    )}
                </TableRowGroup>
            )}
        </ChannelSettingsScaffold>
    )
}

const styles = StyleSheet.create(theme => ({
    invite: { flexDirection: 'row', gap: theme.space.PX_8 },
}))
