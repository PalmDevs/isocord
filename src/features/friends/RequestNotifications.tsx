import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { useSessionStore } from '../../core/react'
import { Text } from '../../design/components/Text'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { usePendingRequestIds } from '../../stores/relationships'
import { displayName, usersStore } from '../../stores/users'
import { RequestRow } from './RequestRow'

/** NotificationCenterForYou: more requests than this are grouped in one row. */
const MAX_REQUESTS = 3

/** FRIEND_REQUESTS_GROUPED: who sent requests, opening the requests screen. */
function GroupedRequests({ ids }: { ids: string[] }) {
    const navigation = useNavigation()
    const first = useSessionStore(usersStore, state =>
        displayName(state.users[ids[0] ?? '']),
    )
    const second = useSessionStore(usersStore, state =>
        displayName(state.users[ids[1] ?? '']),
    )
    return (
        <TableRow
            icon={<TableRowIcon name="FriendsIcon" />}
            label={t('friends.grouped', {
                user: first,
                user2: second,
                count: ids.length - 2,
            })}
            subLabel={t('friends.viewRequests')}
            arrow
            onPress={() => navigation.navigate('friendRequests')}
        />
    )
}

/** The Notifications tab's incoming friend requests, above Recent Activity. Draws nothing without one. */
export function RequestNotifications() {
    const ids = usePendingRequestIds(RelationshipType.PENDING_INCOMING)
    if (ids.length === 0) return null
    return (
        <View style={styles.container}>
            <Text
                variant="text-sm/semibold"
                color="TEXT_MUTED"
                accessibilityRole="header"
            >
                {t('friends.requests')}
            </Text>
            <TableRowGroup hasIcons>
                {ids.length > MAX_REQUESTS ? (
                    <GroupedRequests ids={ids} />
                ) : (
                    ids.map(id => (
                        <RequestRow
                            key={id}
                            userId={id}
                            type={RelationshipType.PENDING_INCOMING}
                        />
                    ))
                )}
            </TableRowGroup>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: {
        paddingHorizontal: theme.space.PX_16,
        paddingVertical: theme.space.PX_8,
        gap: theme.space.PX_8,
    },
}))
