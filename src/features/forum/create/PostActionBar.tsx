import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Permission } from '../../../core/discord/permissions'
import { useSession } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import {
    IconButton,
    ToggleIconButton,
} from '../../../design/components/buttons/IconButton'
import { t } from '../../../i18n'
import { useChannelPermissions } from '../../../stores/permissions'
import { Reveal } from '../../chat/composer/floating'
import { cooldownText } from '../../chat/composer/TypingIndicator'
import { useAttachments } from '../../upload'
import { AttachmentStrip, MediaSourceRow } from '../../upload/composerSlots'
import {
    openForumPostTagsSheet,
    useVisibleForumTags,
} from './ForumPostTagsSheet'

/**
 * ForumComposer's ActionBar: the pending files and where to add them from, then the files and tags buttons and Post.
 * The files are the composer's media row (gallery, camera, files) rather than the reference's media keyboard.
 * During the forum's slowmode, Post shows the time left (the reference's Post does nothing then).
 */
export function PostActionBar({
    channelId,
    tagIds,
    onChangeTags,
    thumbnails,
    cooldown,
    canPost,
    submitting,
    onPost,
}: {
    channelId: string
    tagIds: string[]
    onChangeTags: (ids: string[]) => void
    /** Whether a file can be set as the post's thumbnail. */
    thumbnails: boolean
    /** Seconds of slowmode left. */
    cooldown: number
    canPost: boolean
    submitting: boolean
    onPost: () => void
}) {
    const session = useSession()
    const items = useAttachments(channelId)
    const tags = useVisibleForumTags(channelId)
    const canAttach =
        (useChannelPermissions(channelId) & Permission.ATTACH_FILES) !== 0n
    const [sourcesOpen, setSourcesOpen] = useState(false)
    // The files are kept under the forum's id and upload to it, as the reference's do.
    const target = { session, channelId, key: channelId, defer: false }
    return (
        <View style={styles.bar}>
            <Reveal open={items.length > 0}>
                <AttachmentStrip items={items} thumbnails={thumbnails} />
            </Reveal>
            <Reveal open={canAttach && sourcesOpen}>
                <MediaSourceRow target={target} />
            </Reveal>
            <View style={styles.actions}>
                {canAttach && (
                    <ToggleIconButton
                        icon="ImageIcon"
                        pressed={sourcesOpen}
                        accessibilityLabel={t('composer.add')}
                        onPress={() => setSourcesOpen(open => !open)}
                    />
                )}
                {tags.length > 0 && (
                    <IconButton
                        icon="TagIcon"
                        variant="secondary"
                        accessibilityLabel={t('forum.create.tags')}
                        onPress={() =>
                            openForumPostTagsSheet(
                                channelId,
                                tagIds,
                                onChangeTags,
                            )
                        }
                    />
                )}
                <Button
                    text={
                        cooldown > 0
                            ? cooldownText(cooldown)
                            : t('forum.create.post')
                    }
                    icon={cooldown > 0 ? 'TimerIcon' : 'ChatIcon'}
                    loading={submitting}
                    disabled={!canPost}
                    onPress={onPost}
                    style={styles.post}
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    // ForumComposer's actionsContainer: a hairline over the base colour.
    bar: {
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: theme.colors.BORDER_SUBTLE,
        backgroundColor: theme.colors.BACKGROUND_BASE_LOW,
        paddingBottom: runtime.insets.bottom,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        padding: theme.space.PX_8,
    },
    post: { marginStart: 'auto' },
}))
