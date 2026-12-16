import { useNavigation } from '@react-navigation/native'
import { StyleSheet } from 'react-native-unistyles'
import { useSessionStore } from '../../../core/react'
import { FloatingActionButton } from '../../../design/components/buttons/FloatingActionButton'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { useChatInputGuard } from '../../chat/composer/guard/useChatInputGuard'
import { useCanStartThread } from '../../chat/composer/state/status'
import { toast } from '../../chat/composer/toast'
import { openOnboardingSteps } from '../../chat/links/openChannel'
import { openCreateForumPost } from './routes'

/**
 * ForumChannel's floating New Post button, dimmed when the user may not post. A member who has not passed the
 * server's verification gets its steps first (openMemberVerificationModal); the post waits for the next press.
 */
export function NewPostButton({ channelId }: { channelId: string }) {
    const navigation = useNavigation()
    const canPost = useCanStartThread(channelId)
    const pending = useChatInputGuard(channelId)?.kind === 'pendingMember'
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.guild_id ?? '',
    )
    return (
        <FloatingActionButton
            icon="PlusLargeIcon"
            accessibilityLabel={t('forum.newPost')}
            disabled={!canPost}
            onPress={() =>
                pending
                    ? openOnboardingSteps(guildId)
                    : openCreateForumPost(navigation, channelId)
            }
            onPressDisabled={() =>
                toast(t('forum.noPostPermission'), 'forum-no-post')
            }
            style={styles.fab}
        />
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    // ForumChannel's positionBottom: above the navigation bar.
    fab: { bottom: theme.space.PX_16 + runtime.insets.bottom },
}))
