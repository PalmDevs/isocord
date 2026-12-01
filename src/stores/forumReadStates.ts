import {
    compareSnowflakes,
    snowflakeTimestamp,
} from '../core/discord/snowflake'
import { isPostClosed } from './forumPosts'
import type { Channel } from './channels/channels'
import type { ReadStatesState } from './readStates'

/** getThreadAckMessageTimestamp: a joined post counts as read up to this long before the join. */
const JOIN_LEEWAY_MS = 5000

const parseDate = (date: string | undefined) => (date && Date.parse(date)) || 0

/**
 * getThreadAckMessageTimestamp: when a post without a read marker counts as read up to, in ms. Just before its
 * creation unless the user joined it or it was closed and reopened.
 */
function unopenedAckTimestamp(post: Channel): number {
    const read = Math.max(
        parseDate(post.member?.join_timestamp) - JOIN_LEEWAY_MS,
        parseDate(post.thread_metadata?.archive_timestamp) - 1,
    )
    return read > 0 ? read : snowflakeTimestamp(post.id) - 1
}

/** ReadState.isForumPostUnread: an open post with messages newer than its read marker. */
export function isPostUnread(
    { acks, lastMessageIds }: Pick<ReadStatesState, 'acks' | 'lastMessageIds'>,
    post: Channel,
): boolean {
    if (isPostClosed(post)) return false
    // Unjoined posts are only tracked by the thread stores.
    const tracked = lastMessageIds[post.id]
    const last =
        compareSnowflakes(tracked, post.last_message_id) > 0
            ? tracked
            : post.last_message_id
    if (!last) return false
    const ack = acks[post.id]
    return (
        snowflakeTimestamp(last) >
        (ack ? snowflakeTimestamp(ack) : unopenedAckTimestamp(post))
    )
}

/**
 * ReadStateStore.isNewForumThread: an open post the user never opened, newer than the forum's read marker when they
 * last came to it (`viewedId`) and than when they joined the server.
 */
export const isPostNew = (
    { acks }: Pick<ReadStatesState, 'acks'>,
    post: Channel,
    viewedId: string,
    joinedAt: string,
): boolean =>
    !isPostClosed(post) &&
    acks[post.id] === undefined &&
    compareSnowflakes(post.id, viewedId) > 0 &&
    snowflakeTimestamp(post.id) > parseDate(joinedAt)
