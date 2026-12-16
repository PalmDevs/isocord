import { useState } from 'react'
import { ChannelFlags } from '../../../core/discord/channelFlags'
import { ChannelType } from '../../../core/discord/channelType'
import { MessageFlag, maxMessageLength } from '../../../core/discord/messages'
import { useSession, useSessionStore } from '../../../core/react'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { usersStore } from '../../../stores/users'
import { noteSent } from '../../chat/composer/outbox/outbox'
import { serializeMessage } from '../../chat/composer/parsing/parse'
import { parseContext } from '../../chat/composer/parsing/parseContext'
import { useSlowmode } from '../../chat/composer/state/status'
import { toast } from '../../chat/composer/toast'
import { createForumPost, sanitizeThreadName } from '../../threads/create'
import {
    clearAttachments,
    UploadError,
    uploadAll,
    useAttachments,
} from '../../upload'
import { clearPostDraft } from './postDraft'
import { usePostDraft } from './usePostDraft'
import type { Channel } from '../../../stores/channels/channels'
import type { AutomodBlock, ForumPostMessage } from '../../threads/create'

/** FormError's errors that show by a field: under the title, or above the message. */
interface PostErrors {
    title?: string
    message?: string
}

/** makeAutomodViolationError: the server's reason, else the reference's for a forum post. */
const automodErrors = ({ blocked, reason }: AutomodBlock): PostErrors => ({
    [blocked]: reason ?? t('forum.create.automodBlocked'),
})

/**
 * ForumComposer's form: the draft's title, message and tags, and the forum's pending files (kept under the forum's
 * id, where they upload). A post needs a title, and a message or a file. A message that is still the forum's
 * template does not count, and the forum's slowmode holds it.
 */
export function useCreatePost(channelId: string) {
    const session = useSession()
    const forum = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const premiumType = useSessionStore(
        usersStore,
        state => state.users[session.userId]?.premium_type,
    )
    const attachments = useAttachments(channelId)
    const draft = usePostDraft(forum, channelId)
    const { template, title, content, tagIds } = draft
    const cooldown = useSlowmode(channelId)
    const [submitting, setSubmitting] = useState(false)
    const [errors, setErrors] = useState<PostErrors>({})
    const trimmed = content.trim()
    const edited = trimmed !== '' && trimmed !== template
    const canPost =
        !submitting &&
        cooldown === 0 &&
        title.trim() !== '' &&
        (template === '' || trimmed !== template) &&
        (trimmed !== '' || attachments.length > 0)
    const hasChanges =
        title !== '' || edited || tagIds.length > 0 || attachments.length > 0

    /** The first message, or null when it is over the length limit (which a toast says). */
    const message = (): ForumPostMessage | null => {
        const sent = serializeMessage(content, parseContext(session, channelId))
        const max = maxMessageLength(premiumType)
        if (sent.content.length <= max)
            return {
                content: sent.content,
                ...(sent.silent && {
                    flags: MessageFlag.SUPPRESS_NOTIFICATIONS,
                }),
            }
        toast(t('composer.tooLong', { length: sent.content.length, max }))
        return null
    }

    /** ForumComposer's handleSubmit. Returns the new post, or nothing when it was not made. */
    const submit = async (): Promise<Channel | undefined> => {
        if (!forum || !canPost) return
        const requireTag = ((forum.flags ?? 0) & ChannelFlags.REQUIRE_TAG) !== 0
        if (requireTag && tagIds.length === 0) {
            setErrors({ message: t('forum.create.tagRequired') })
            return
        }
        const first = message()
        if (!first) return
        setErrors({})
        setSubmitting(true)
        try {
            const files = await uploadAll(session, channelId)
            if (files.length > 0) first.attachments = files
            const post = await createForumPost(session, forum, {
                name: sanitizeThreadName(title),
                appliedTags: tagIds,
                message: first,
            })
            if (post === 'nameRequired')
                setErrors({ title: t('forum.create.titleRequired') })
            else if (post === 'failed') toast(t('error.generic'))
            else if ('blocked' in post) setErrors(automodErrors(post))
            else {
                noteSent(session, channelId)
                clearPostDraft(session, channelId)
                clearAttachments(session, channelId)
                return post
            }
        } catch (error) {
            if (!(error instanceof UploadError)) throw error
            // The file that failed shows its retry button.
            toast(t('error.generic'))
        } finally {
            setSubmitting(false)
        }
    }

    return {
        forum,
        ...draft,
        attachments,
        cooldown,
        /** Media channels: a picture or video can be the post's thumbnail. */
        thumbnails: forum?.type === ChannelType.GUILD_MEDIA,
        submitting,
        errors,
        canPost,
        hasChanges,
        submit,
    }
}
