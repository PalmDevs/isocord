import { useNavigation } from '@react-navigation/native'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import { StatusAvatar } from '../../design/components/avatars/StatusAvatar'
import { SearchField } from '../../design/components/inputs/SearchField'
import { NavigatorHeader } from '../../design/components/layout/NavigatorHeader'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { presencesStore } from '../../stores/presences'
import { openDmChannel } from '../../stores/relationships'
import { useNameOf } from '../names/names'
import { FriendsList } from './FriendsList'
import { openCreatedChannel } from './openCreatedChannel'
import { useFriends } from './useFriends'
import type { User } from '../../stores/users'

const AVATAR_SIZE = 32

function FriendRow({
    user,
    start,
    end,
    onPress,
}: {
    user: User
    start: boolean
    end: boolean
    onPress: () => void
}) {
    const { theme } = useUnistyles()
    const presence = useSessionStore(
        presencesStore,
        state => state.presences[user.id],
    )
    const nameOf = useNameOf(undefined)
    return (
        <TableRow
            label={nameOf(user)}
            labelLineClamp={1}
            subLabel={user.username}
            subLabelLineClamp={1}
            icon={
                <StatusAvatar
                    user={user}
                    size={AVATAR_SIZE}
                    status={presence?.status ?? 'offline'}
                    mobile={presence?.mobile}
                    streaming={presence?.streaming}
                    cutoutBackground={theme.colors.CARD_MUTED_BG}
                />
            }
            start={start}
            end={end}
            onPress={onPress}
        />
    )
}

/** New Group and Add a Friend, above the friends while nothing is searched. */
function Actions() {
    const navigation = useNavigation()
    return (
        <View style={styles.actions}>
            <TableRowGroup hasIcons>
                <TableRow
                    icon={<TableRowIcon name="GroupPlusIcon" />}
                    label={t('newMessage.newGroup')}
                    arrow
                    onPress={() => navigation.navigate('newGroup')}
                />
                <TableRow
                    icon={<TableRowIcon name="UserPlusIcon" />}
                    label={t('newMessage.addFriend')}
                    arrow
                    onPress={() => navigation.navigate('addFriends')}
                />
            </TableRowGroup>
        </View>
    )
}

/**
 * NewMessageScreen. Departs from the reference: a friend's row opens the DM instead of a chat preview, and several
 * people are picked in New Group.
 */
export function NewMessageScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const [query, setQuery] = useState('')
    const friends = useFriends(query)
    const opening = useRef(false)

    const open = async (userId: string) => {
        if (opening.current) return
        opening.current = true
        await openCreatedChannel(navigation, openDmChannel(session, userId))
        opening.current = false
    }

    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('messages.newMessage')}
                onBack={() => navigation.goBack()}
                backLabel={t('common.back')}
            />
            <View style={styles.search}>
                <SearchField
                    size="md"
                    value={query}
                    onChangeText={setQuery}
                    placeholder={t('share.searchLabel')}
                    accessibilityLabel={t('share.searchLabel')}
                />
            </View>
            <FriendsList
                friends={friends}
                query={query}
                header={query.trim() === '' ? <Actions /> : undefined}
                renderFriend={(user, position) => (
                    <FriendRow
                        user={user}
                        {...position}
                        onPress={() => void open(user.id)}
                    />
                )}
            />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: { flex: 1, backgroundColor: theme.colors.BACKGROUND_BASE_LOWER },
    search: {
        paddingHorizontal: theme.space.PX_16,
        paddingVertical: theme.space.PX_8,
    },
    actions: { paddingBottom: theme.space.PX_24 },
}))
