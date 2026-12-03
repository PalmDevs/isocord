import { AuditLogChangeKey as K } from '../../../../../core/discord/auditLog'
import type { ForumTag } from '../../../../../core/discord/forum'
import type { AuditChange, AuditLogContext } from './context'

const list = <T>(value: unknown) => (Array.isArray(value) ? (value as T[]) : [])

/** transformAvailableForumTagChange: the one tag a forum's `available_tags` gained, lost or changed. */
function availableTags(change: AuditChange): AuditChange[] {
    const before = list<ForumTag>(change.oldValue)
    const after = list<ForumTag>(change.newValue)
    const only = (tags: ForumTag[], others: ForumTag[]) =>
        tags.find(tag => !others.some(other => other.id === tag.id))
    const added = only(after, before)
    if (added) return [{ key: K.TAG_ADD, newValue: added }]
    const removed = only(before, after)
    if (removed) return [{ key: K.TAG_DELETE, newValue: removed }]
    for (const tag of before) {
        const next = after.find(other => other.id === tag.id)
        if (
            next &&
            (next.name !== tag.name ||
                next.emoji_id !== tag.emoji_id ||
                next.emoji_name !== tag.emoji_name)
        )
            return [{ key: K.TAG_EDIT, oldValue: tag, newValue: next }]
    }
    return []
}

/** transformAppliedForumTagChange: the tags a post gained and lost, named by its forum. */
function appliedTags(
    change: AuditChange,
    threadId: string,
    context: AuditLogContext,
): AuditChange[] {
    const before = list<string>(change.oldValue)
    const after = list<string>(change.newValue)
    const forum = context.channels[context.channels[threadId]?.parent_id ?? '']
    const tag = (id: string) =>
        forum?.available_tags?.find(t => t.id === id) ?? { id, name: id }
    return [
        ...after
            .filter(id => !before.includes(id))
            .map(id => ({ key: K.TAG_ADD, newValue: tag(id) })),
        ...before
            .filter(id => !after.includes(id))
            .map(id => ({ key: K.TAG_DELETE, newValue: tag(id) })),
    ]
}

export const transformTags = (
    change: AuditChange,
    targetId: string,
    context: AuditLogContext,
): AuditChange[] =>
    change.key === K.AVAILABLE_TAGS
        ? availableTags(change)
        : appliedTags(change, targetId, context)
