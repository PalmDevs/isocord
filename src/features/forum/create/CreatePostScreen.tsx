import { useNavigation, useRoute } from '@react-navigation/native'
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'
import { useSession } from '../../../core/react'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { NavigatorHeader } from '../../../design/components/layout/NavigatorHeader'
import { RevealScrollView } from '../../../design/components/layout/RevealScrollView'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { useRichText } from '../../chat/composer/input/RichTextField'
import { parseContext } from '../../chat/composer/parsing/parseContext'
import { openStackedChat } from '../../chat/links/openChannel'
import { channelIcon } from '../../servers/channelIcon'
import { ForumPostTags } from '../ForumPostTags'
import { openForumGuidelines } from './ForumGuidelinesAlert'
import { useVisibleForumTags } from './ForumPostTagsSheet'
import { hasSeenGuidelines } from './guidelinesSeen'
import { PostActionBar } from './PostActionBar'
import { PostEditor } from './PostEditor'
import { useCreatePost } from './useCreatePost'
import { useSaveDraftGuard } from './useSaveDraftGuard'
import type { RefObject } from 'react'
import type { ForumTag } from '../../../core/discord/forum'
import type { TextInputRef } from '../../../design/components/inputs/TextInput'
import type { Channel } from '../../../stores/channels/channels'
import type { CreateForumPostParams } from './routes'

/**
 * Shows the forum's guidelines once the screen is up, the first time a post is started in it (ForumChannel's
 * startCreateForumPostFlow shows them before). Returns whether they show, so the title waits to take focus.
 */
function useFirstGuidelines(
    forum: Channel | undefined,
    titleRef: RefObject<TextInputRef | null>,
): boolean {
    const session = useSession()
    const navigation = useNavigation()
    const [show] = useState(
        () => !!forum?.topic && !hasSeenGuidelines(session, forum.id),
    )
    // biome-ignore lint/correctness/useExhaustiveDependencies: once, when the screen opens
    useEffect(() => {
        if (show && forum)
            openForumGuidelines(session, forum, navigation, () =>
                titleRef.current?.focus(),
            )
    }, [])
    return show
}

/** ForumComposer's Tags: the picked tags, in the order picked. */
function AppliedTags({ channelId, ids }: { channelId: string; ids: string[] }) {
    const tags = useVisibleForumTags(channelId)
    const applied = ids
        .map(id => tags.find(tag => tag.id === id))
        .filter((tag): tag is ForumTag => tag !== undefined)
    if (applied.length === 0) return null
    return (
        <View style={styles.tags}>
            <Icon name="TagIcon" size="sm" color="ICON_SUBTLE" />
            <ForumPostTags tags={applied} />
        </View>
    )
}

/**
 * ForumComposer (the create forum post modal): a title, a message with files and tags, posted to a forum or media
 * channel. The post opens over the forum once made.
 */
export function CreatePostScreen() {
    const { channelId } = useRoute().params as CreateForumPostParams
    const session = useSession()
    const navigation = useNavigation()
    const { bottom } = useSafeAreaInsets()
    const form = useCreatePost(channelId)
    const close = useSaveDraftGuard(form.hasChanges, form.discard)
    const field = useRichText(
        form.content,
        () => parseContext(session, channelId),
        form.setContent,
    )
    const titleRef = useRef<TextInputRef>(null)
    const guidelinesFirst = useFirstGuidelines(form.forum, titleRef)
    const { forum } = form
    if (!forum) return null
    const onPost = async () => {
        const post = await form.submit()
        if (!post) return
        close()
        openStackedChat(post.id)
    }
    return (
        <KeyboardAvoidingView
            behavior="padding"
            // The action bar's own bottom inset is under the keyboard.
            keyboardVerticalOffset={-bottom}
            style={styles.page}
        >
            <NavigatorHeader
                title={t('forum.create.title')}
                subtitle={forum.name}
                subtitleIcon={
                    <Icon
                        name={channelIcon(forum.type)}
                        size="xxs"
                        color="TEXT_MUTED"
                    />
                }
                // The page's colour, as ForumComposer's header has.
                backgroundColor="BACKGROUND_BASE_LOW"
                backIcon="XLargeIcon"
                backLabel={t('common.close')}
                onBack={() => navigation.goBack()}
                trailing={
                    forum.topic ? (
                        <IconButton
                            icon="BookCheckIcon"
                            variant="icon-only"
                            size="md"
                            accessibilityLabel={t('forum.guidelines.title')}
                            onPress={() =>
                                openForumGuidelines(session, forum, navigation)
                            }
                        />
                    ) : undefined
                }
            />
            <RevealScrollView
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                style={styles.page}
                contentContainerStyle={styles.content}
            >
                <PostEditor
                    forum={forum}
                    title={form.title}
                    onChangeTitle={form.setTitle}
                    field={field}
                    errors={form.errors}
                    autoFocus={!guidelinesFirst}
                    titleRef={titleRef}
                />
            </RevealScrollView>
            <AppliedTags channelId={channelId} ids={form.tagIds} />
            <PostActionBar
                channelId={channelId}
                tagIds={form.tagIds}
                onChangeTags={form.setTagIds}
                thumbnails={form.thumbnails}
                cooldown={form.cooldown}
                canPost={form.canPost}
                submitting={form.submitting}
                onPost={() => void onPost()}
            />
        </KeyboardAvoidingView>
    )
}

const styles = StyleSheet.create(theme => ({
    page: { flex: 1, backgroundColor: theme.colors.BACKGROUND_BASE_LOW },
    content: { paddingBottom: theme.space.PX_16 },
    tags: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        padding: theme.space.PX_8,
        backgroundColor: theme.colors.BACKGROUND_BASE_LOW,
    },
}))
