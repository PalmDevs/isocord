import { useNavigation } from '@react-navigation/native'
import { RelationshipType } from '../../core/discord/relationships'
import { Badge } from '../../design/components/Badge'
import { Button } from '../../design/components/buttons/Button'
import { t } from '../../i18n'
import { usePendingRequestCount } from '../../stores/relationships'

/**
 * The Notifications header's way to the requests, with how many came in. Departs from the reference, which lists them
 * in the feed: the desktop inbox has this button. Shown at none too, for the requests sent.
 */
export function RequestsButton() {
    const navigation = useNavigation()
    const count = usePendingRequestCount(RelationshipType.PENDING_INCOMING)
    const label = t('friends.requests')
    return (
        <Button
            size="sm"
            variant="secondary"
            icon="FriendsIcon"
            text={count > 0 ? <Badge count={count} /> : undefined}
            accessibilityLabel={count > 0 ? `${label}, ${count}` : label}
            onPress={() => navigation.navigate('friendRequests')}
        />
    )
}
