import { readJson, writeJson } from '../../../core/storage'
import { loadDraft, saveDraft } from '../../chat/composer/outbox/drafts'
import type { Session } from '../../../core/session'

/** DraftType.ThreadSettings of a forum: the new post's title and tags. Its message is the forum's own draft. */
interface PostSettings {
    name: string
    appliedTags: string[]
}

const key = (channelId: string) => `forum.postDraft.${channelId}`

/** A forum's unsent post: the title, tags and message the composer opens with. */
export interface PostDraft extends PostSettings {
    content: string
}

export function loadPostDraft(session: Session, channelId: string): PostDraft {
    const settings = readJson<PostSettings>(session.storage, key(channelId))
    return {
        name: settings?.name ?? '',
        appliedTags: settings?.appliedTags ?? [],
        content: loadDraft(session, channelId),
    }
}

/** DraftActionCreators.changeThreadSettings: keeps the title and tags as they are typed and picked. */
export function savePostSettings(
    session: Session,
    channelId: string,
    settings: PostSettings,
) {
    if (settings.name === '' && settings.appliedTags.length === 0)
        session.storage.remove(key(channelId))
    else writeJson(session.storage, key(channelId), settings)
}

/**
 * DraftActionCreators.changeDraft for the post's message. DraftStore keeps the forum's template as no draft, so
 * the template comes back if the forum's template changes.
 */
export function savePostContent(
    session: Session,
    channelId: string,
    content: string,
    template: string,
) {
    saveDraft(session, channelId, content.trim() === template ? '' : content)
}

/** DraftActionCreators.clearDraft of the thread settings and the message. */
export function clearPostDraft(session: Session, channelId: string) {
    session.storage.remove(key(channelId))
    saveDraft(session, channelId, '')
}
