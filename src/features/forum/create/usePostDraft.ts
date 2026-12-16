import { useState } from 'react'
import { useSession } from '../../../core/react'
import { removeAttachment, uploadsStore } from '../../upload'
import {
    clearPostDraft,
    loadPostDraft,
    savePostContent,
    savePostSettings,
} from './postDraft'
import type { Channel } from '../../../stores/channels/channels'

/** ForumHooks.useChannelTemplate: the forum's template, trimmed, or '' without one. */
export const channelTemplate = (forum: Channel | undefined) =>
    forum?.template?.trim() ?? ''

/**
 * ForumComposer's title, tags and message, opened from the forum's draft and saved to it as they change. The message
 * starts as the forum's template when the draft has none. Tags the forum no longer has are dropped.
 */
export function usePostDraft(forum: Channel | undefined, channelId: string) {
    const session = useSession()
    const template = channelTemplate(forum)
    const [draft] = useState(() => loadPostDraft(session, channelId))
    const [title, setTitleState] = useState(draft.name)
    const [tagIds, setTagIdsState] = useState(() =>
        draft.appliedTags.filter(id =>
            forum?.available_tags?.some(tag => tag.id === id),
        ),
    )
    const [content, setContentState] = useState(
        draft.content.trim() !== '' ? draft.content : template,
    )

    const setTitle = (name: string) => {
        setTitleState(name)
        savePostSettings(session, channelId, { name, appliedTags: tagIds })
    }
    const setTagIds = (ids: string[]) => {
        setTagIdsState(ids)
        savePostSettings(session, channelId, { name: title, appliedTags: ids })
    }
    const setContent = (text: string) => {
        setContentState(text)
        savePostContent(session, channelId, text, template)
    }

    /** ForumComposerModal's Discard: forgets the draft, and drops its files and their uploads. */
    const discard = () => {
        clearPostDraft(session, channelId)
        const items =
            session.get(uploadsStore).getState().channels[channelId] ?? []
        for (const item of items) removeAttachment(session, item.id)
    }

    return {
        template,
        title,
        setTitle,
        tagIds,
        setTagIds,
        content,
        setContent,
        discard,
    }
}
