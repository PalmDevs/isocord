import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { RelationshipType } from '../../core/discord/relationships'
import { useSessionStore } from '../../core/react'
import { Button } from '../../design/components/buttons/Button'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { relationshipsStore } from '../../stores/relationships'
import { settingsStore } from '../../stores/settings/settingsStore'

/**
 * FriendRequestNote: a request's personalized message. One received stays covered until "View Request" is pressed,
 * and doesn't show while HideFriendRequestNotes is on. Returns null without one.
 */
export function RequestNote({ userId }: { userId: string }) {
    const hidden = useSessionStore(
        settingsStore,
        state => state.hideFriendRequestNotes === true,
    )
    const note = useSessionStore(
        relationshipsStore,
        state => state.byId[userId]?.note,
    )
    const sent = useSessionStore(
        relationshipsStore,
        state => state.byId[userId]?.type === RelationshipType.PENDING_OUTGOING,
    )
    const [revealed, setRevealed] = useState(false)
    if (hidden || !note) return null
    if (!sent && !revealed)
        return (
            <View style={styles.cover}>
                <Button
                    size="sm"
                    variant="secondary"
                    icon="EyeIcon"
                    text={t('friends.viewNote')}
                    onPress={() => setRevealed(true)}
                />
            </View>
        )
    return (
        <View style={styles.note}>
            <Text variant="redesign/message-preview/normal">{note}</Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    cover: { marginTop: theme.space.PX_8, alignItems: 'flex-start' },
    note: {
        marginTop: theme.space.PX_8,
        padding: theme.space.PX_12,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.BACKGROUND_MOD_SUBTLE,
    },
}))
