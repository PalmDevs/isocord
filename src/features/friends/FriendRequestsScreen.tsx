import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { FlatList, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { logger } from '../../core/log'
import { useSession } from '../../core/react'
import { SegmentedControl } from '../../design/components/inputs/SegmentedControl'
import { useSegmentedControlState } from '../../design/components/inputs/useSegmentedControlState'
import { NavigatorHeader } from '../../design/components/layout/NavigatorHeader'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import {
    clearIncomingRequests,
    pendingRequestIds,
    relationshipsStore,
    usePendingRequestIds,
} from '../../stores/relationships'
import { HeaderSubmit } from '../channelSettings/Scaffold'
import { showToast } from '../toasts'
import { RequestRow } from './RequestRow'
import type { Session } from '../../core/session'

const log = logger('Friends')

/** MINIMUM_PENDING_INCOMING_COUNT_FOR_CLEAR_ALL. */
const MIN_FOR_CLEAR_ALL = 5

/** ClearAllIncomingRequestsAlertModal. */
function confirmClearAll(session: Session, count: number): void {
    showConfirmModal({
        key: 'clear-all-incoming-requests',
        title: t('friends.clearTitle'),
        content: t('friends.clearBody', { count }),
        confirmText: t('friends.confirm'),
        onConfirm: () =>
            clearIncomingRequests(session).catch(error => {
                log.warn('Clearing the friend requests failed', error)
                showToast({ content: t('error.generic'), variant: 'critical' })
            }),
    })
}

/** FriendRequestsScreen: the requests received and sent, each on a tab. Spam and ignored requests are not shown. */
export function FriendRequestsScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const incoming = usePendingRequestIds(RelationshipType.PENDING_INCOMING)
    const outgoing = usePendingRequestIds(RelationshipType.PENDING_OUTGOING)
    // Sent first when nothing was received.
    const [defaultIndex] = useState(() => {
        const { byId } = session.get(relationshipsStore).getState()
        return pendingRequestIds(byId, RelationshipType.PENDING_INCOMING)
            .length === 0 &&
            pendingRequestIds(byId, RelationshipType.PENDING_OUTGOING).length >
                0
            ? 1
            : 0
    })
    const [index, setIndex] = useState(defaultIndex)
    const tabs = useSegmentedControlState({
        items: [
            { id: 'incoming', label: t('friends.received') },
            { id: 'outgoing', label: t('friends.sent') },
        ],
        defaultIndex,
        onSetActiveIndex: setIndex,
    })
    const received = index === 0
    const ids = received ? incoming : outgoing
    const type = received
        ? RelationshipType.PENDING_INCOMING
        : RelationshipType.PENDING_OUTGOING

    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('friends.requests')}
                onBack={() => navigation.goBack()}
                backLabel={t('common.back')}
                trailing={
                    received &&
                    incoming.length >= MIN_FOR_CLEAR_ALL && (
                        <HeaderSubmit
                            label={t('search.clearAll')}
                            enabled
                            submitting={false}
                            onPress={() =>
                                confirmClearAll(session, incoming.length)
                            }
                        />
                    )
                }
            />
            <View style={styles.tabs}>
                <SegmentedControl state={tabs} />
            </View>
            <FlatList
                data={ids}
                keyExtractor={id => id}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                    <Text
                        variant="text-md/medium"
                        color="TEXT_MUTED"
                        style={styles.empty}
                    >
                        {t(received ? 'friends.noIncoming' : 'friends.noSent')}
                    </Text>
                }
                renderItem={({ item, index: row }) => (
                    <RequestRow
                        userId={item}
                        type={type}
                        start={row === 0}
                        end={row === ids.length - 1}
                    />
                )}
            />
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    container: { flex: 1, backgroundColor: theme.colors.BACKGROUND_BASE_LOWER },
    tabs: { padding: theme.space.PX_16 },
    list: {
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_16,
    },
    empty: { textAlign: 'center', padding: theme.space.PX_16 },
}))
