import { FlatList } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import type { ReactElement } from 'react'
import type { User } from '../../stores/users'

/** The friends to pick from, under an optional header (NewMessageUserList). */
export function FriendsList({
    friends,
    query,
    header,
    renderFriend,
}: {
    friends: User[]
    query: string
    header?: ReactElement
    renderFriend: (
        user: User,
        position: { start: boolean; end: boolean },
    ) => ReactElement
}) {
    const searching = query.trim() !== ''
    return (
        <FlatList
            data={friends}
            keyExtractor={user => user.id}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            ListHeaderComponent={header}
            ListEmptyComponent={
                <Text
                    variant="text-md/medium"
                    color="TEXT_MUTED"
                    style={styles.empty}
                >
                    {t(
                        searching
                            ? 'newMessage.noResults'
                            : 'newMessage.noFriends',
                    )}
                </Text>
            }
            renderItem={({ item, index }) =>
                renderFriend(item, {
                    start: index === 0,
                    end: index === friends.length - 1,
                })
            }
        />
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    list: {
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_16,
    },
    empty: { textAlign: 'center', padding: theme.space.PX_16 },
}))
