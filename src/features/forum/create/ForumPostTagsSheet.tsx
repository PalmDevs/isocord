import { useState } from 'react'
import { MAX_APPLIED_TAGS } from '../../../core/discord/forum'
import { Permission } from '../../../core/discord/permissions'
import { useSessionStore } from '../../../core/react'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { useChannelPermissions } from '../../../stores/permissions'
import { ForumTagChips } from '../ForumTagChips'
import type { ForumTag } from '../../../core/discord/forum'

const NO_TAGS: ForumTag[] = []

/** ForumTagHooks.useVisibleForumTags: the forum's tags, without the moderated ones unless the user has MANAGE_THREADS. */
export function useVisibleForumTags(channelId: string): ForumTag[] {
    const tags = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.available_tags ?? NO_TAGS,
    )
    const permissions = useChannelPermissions(channelId)
    const moderator =
        (permissions & Permission.MANAGE_THREADS) === Permission.MANAGE_THREADS
    return moderator ? tags : tags.filter(tag => !tag.moderated)
}

/**
 * ForumPostTagsActionSheet: the tags a new post can take, in the order picked, up to MAX_APPLIED_TAGS. A change
 * applies at once, as the forum's filter sheet does, rather than on the reference's Save.
 */
function ForumPostTagsSheet({
    channelId,
    initialIds,
    onChange,
}: {
    channelId: string
    initialIds: string[]
    onChange: (ids: string[]) => void
}) {
    const tags = useVisibleForumTags(channelId)
    const [selected, setSelected] = useState(initialIds)
    const full = selected.length >= MAX_APPLIED_TAGS
    const toggle = (id: string) => {
        const next = selected.includes(id)
            ? selected.filter(other => other !== id)
            : [...selected, id]
        setSelected(next)
        onChange(next)
    }
    return (
        // Fits its tags: a forum has at most MAX_FORUM_TAGS, which take no more than the screen.
        <ActionSheet
            header={
                <BottomSheetTitleHeader
                    title={t('forum.create.selectTags')}
                    subtitle={t('forum.create.tagsOrder')}
                />
            }
        >
            <ForumTagChips
                tags={tags}
                selectedIds={selected}
                disabledIds={
                    full
                        ? new Set(
                              tags
                                  .filter(tag => !selected.includes(tag.id))
                                  .map(tag => tag.id),
                          )
                        : undefined
                }
                onToggle={toggle}
            />
        </ActionSheet>
    )
}

/** Opens the tag picker of a new post in a forum. */
export function openForumPostTagsSheet(
    channelId: string,
    initialIds: string[],
    onChange: (ids: string[]) => void,
) {
    openActionSheet(
        `forum-post-tags-${channelId}`,
        <ForumPostTagsSheet
            channelId={channelId}
            initialIds={initialIds}
            onChange={onChange}
        />,
    )
}
