import { useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { useSession, useSessionStore } from '../../core/react'
import { Avatar } from '../../design/components/avatars/Avatar'
import { IconButton } from '../../design/components/buttons/IconButton'
import { Stack } from '../../design/components/layout/Stack'
import { Text } from '../../design/components/Text'
import { TableRow } from '../../design/components/table/TableRow'
import { t } from '../../i18n'
import { displayName, usersStore } from '../../stores/users'
import { openProfileSheet } from '../userProfile/openProfileSheet'
import { RequestNote } from './RequestNote'
import { acceptRequest, dismissRequest } from './requestActions'

/** The relationship types of a request. */
export type PendingType =
    | typeof RelationshipType.PENDING_INCOMING
    | typeof RelationshipType.PENDING_OUTGOING

/** UserRow's avatar. */
const AVATAR_SIZE = 32

/**
 * IncomingFriendRequestRow and the outgoing row of FriendRequestsScreen: the user, with buttons to answer the
 * request or cancel it. The row goes when the relationship does. Its buttons wait for the answer meanwhile.
 */
export function RequestRow({
    userId,
    type,
    start,
    end,
}: {
    userId: string
    type: PendingType
    start?: boolean
    end?: boolean
}) {
    const session = useSession()
    const user = useSessionStore(usersStore, state => state.users[userId])
    const [busy, setBusy] = useState(false)
    if (!user) return null
    const name = displayName(user)
    const incoming = type === RelationshipType.PENDING_INCOMING
    const run = (action: typeof acceptRequest) => {
        setBusy(true)
        void action(session, userId).finally(() => setBusy(false))
    }
    return (
        <TableRow
            label={name}
            labelLineClamp={1}
            subLabel={
                <>
                    <Text
                        variant="text-xs/medium"
                        color="TEXT_SUBTLE"
                        lineClamp={1}
                    >
                        {user.username}
                    </Text>
                    <RequestNote userId={userId} />
                </>
            }
            accessibilityLabel={
                incoming ? t('friends.requestFrom', { name }) : name
            }
            icon={<Avatar user={user} size={AVATAR_SIZE} />}
            start={start}
            end={end}
            onPress={() => openProfileSheet(session, userId)}
            trailing={
                <Stack direction="horizontal" style={styles.actions}>
                    <IconButton
                        icon="XSmallIcon"
                        size="sm"
                        variant="tertiary"
                        disabled={busy}
                        accessibilityLabel={t(
                            incoming
                                ? 'friends.ignoreRequest'
                                : 'friends.cancelRequest',
                            { name },
                        )}
                        onPress={() => run(dismissRequest)}
                    />
                    {incoming && (
                        <IconButton
                            icon="CheckmarkLargeIcon"
                            size="sm"
                            variant="active"
                            disabled={busy}
                            accessibilityLabel={t('friends.acceptRequest', {
                                name,
                            })}
                            onPress={() => run(acceptRequest)}
                        />
                    )}
                </Stack>
            }
        />
    )
}

const styles = StyleSheet.create({
    actions: { alignItems: 'center' },
})
