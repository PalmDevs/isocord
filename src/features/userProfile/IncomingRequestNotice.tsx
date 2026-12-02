import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { useSession } from '../../core/react'
import { Button } from '../../design/components/buttons/Button'
import { t } from '../../i18n'
import { useRelationshipType } from '../../stores/relationships'
import { displayName } from '../../stores/users'
import { RequestNote } from '../friends/RequestNote'
import { acceptRequest, dismissRequest } from '../friends/requestActions'
import { MarkupText } from './safety/SafetyParts'
import type { User } from '../../stores/users'

/**
 * UserProfileIncomingFriendRequest: "X sent you a friend request.", its note, and Accept and Ignore, in a card.
 * Its buttons wait for the answer.
 */
export function IncomingRequestNotice({ user }: { user: User }) {
    const session = useSession()
    const incoming =
        useRelationshipType(user.id) === RelationshipType.PENDING_INCOMING
    const [busy, setBusy] = useState(false)
    if (!incoming) return null
    const run = (action: typeof acceptRequest) => {
        setBusy(true)
        void action(session, user.id).finally(() => setBusy(false))
    }
    return (
        <View style={styles.card}>
            <MarkupText
                textKey="userProfile.incomingRequest"
                values={{ username: displayName(user) }}
                variant="text-sm/semibold"
                color="TEXT_DEFAULT"
            />
            <RequestNote userId={user.id} />
            <View style={styles.buttons}>
                <Button
                    size="sm"
                    variant="primary"
                    text={t('userProfile.accept')}
                    disabled={busy}
                    onPress={() => run(acceptRequest)}
                />
                <Button
                    size="sm"
                    variant="secondary"
                    text={t('userProfile.ignore')}
                    disabled={busy}
                    onPress={() => run(dismissRequest)}
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // UserProfileSharedStyles.card, as in RemediatedNotice, with the reference's container.
    card: {
        // Closer to the identity than the content's gap.
        marginTop: -theme.space.PX_8,
        padding: theme.space.PX_12,
        borderRadius: theme.radii.md,
        borderWidth: 1,
        borderColor: theme.colors.BORDER_MUTED,
    },
    buttons: {
        flexDirection: 'row',
        columnGap: theme.space.PX_12,
        marginTop: theme.space.PX_16,
    },
}))
