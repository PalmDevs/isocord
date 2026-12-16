import { readJson, writeJson } from '../../../core/storage'
import type { Session } from '../../../core/session'

/** ForumGuidelinesManager's formGuidelinesStorageKey. Kept per account here, on the device as the reference does. */
const STORAGE_KEY = 'forum.seenGuidelines'

const seen = (session: Session) =>
    readJson<string[]>(session.storage, STORAGE_KEY) ?? []

/** ForumGuidelinesManager.hasSeen: whether the forum's guidelines were shown before. */
export const hasSeenGuidelines = (session: Session, channelId: string) =>
    seen(session).includes(channelId)

/** ForumGuidelinesManager.markAsSeen. */
export function markGuidelinesSeen(session: Session, channelId: string) {
    const ids = seen(session)
    if (!ids.includes(channelId))
        writeJson(session.storage, STORAGE_KEY, [...ids, channelId])
}
