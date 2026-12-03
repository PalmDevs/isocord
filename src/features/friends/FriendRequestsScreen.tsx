import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { FlatList, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { logger } from '../../core/log'
import { useSession } from '../../core/react'
import {
    SegmentedControl,
    SegmentedControlPages,
} from '../../design/components/inputs/SegmentedControl'
import { useSegmentedControlState } from '../../design/components/inputs/useSegmentedControlState'
import { NavigatorHeader } from '../../design/components/layout/NavigatorHeader'
import { HeaderSubmit } from '../../design/components/layout/SettingsScaffold'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import {
    clearIncomingRequests,
    pendingRequestIds,
    relationshipsStore,
    usePendingRequestIds,
} from '../../stores/relationships'
import { showToast } from '../toasts'
import { RequestRow } from './RequestRow'
import type { Session } from '../../core/session'
import type { PendingType } from './RequestRow'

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

/** The requests received or sent, newest first. */
function RequestsPage({ type }: { type: PendingType }) {
    const ids = usePendingRequestIds(type)
    const received = type === RelationshipType.PENDING_INCOMING
    return (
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
            renderItem={({ item, index }) => (
                <RequestRow
                    userId={item}
                    type={type}
                    start={index === 0}
                    end={index === ids.length - 1}
                />
            )}
        />
    )
}

/**
 * FriendRequestsScreen: the requests received and sent, each on a page to swipe between, which the reference's are
 * not. Spam and ignored requests are not shown.
 */
export function FriendRequestsScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const incoming = usePendingRequestIds(RelationshipType.PENDING_INCOMING)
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
    const tabs = useSegmentedControlState({
        items: [
            {
                id: 'incoming',
                label: t('friends.received'),
                page: <RequestsPage type={RelationshipType.PENDING_INCOMING} />,
            },
            {
                id: 'outgoing',
                label: t('friends.sent'),
                page: <RequestsPage type={RelationshipType.PENDING_OUTGOING} />,
            },
        ],
        defaultIndex,
    })

    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('friends.requests')}
                onBack={() => navigation.goBack()}
                backLabel={t('common.back')}
                trailing={
                    tabs.selectedIndex === 0 &&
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
            <SegmentedControlPages state={tabs} />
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
