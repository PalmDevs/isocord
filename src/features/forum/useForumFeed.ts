import { useEffect } from 'react'
import { useSession, useSessionStore } from '../../core/react'
import {
    feedKey,
    forumPostsStore,
    isPostClosed,
    isPostPinned,
    loadForumPage,
} from '../../stores/forumPosts'
import type { ForumQuery } from '../../stores/forumPosts'

const NO_IDS: string[] = []
const ID_SEPARATOR = ','

/**
 * The posts of a forum for a query, pinned ones first (ForumUtils.sortPinnedFirst) and closed ones apart, loading
 * the first page when the query has none yet. Neither list has duplicates. A post's data is read by its card, so the list only changes
 * when posts are added, removed or pinned.
 */
export function useForumFeed(channelId: string, query: ForumQuery) {
    const session = useSession()
    const key = feedKey(channelId, query)
    const feed = useSessionStore(forumPostsStore, state => state.feeds[key])
    // The pinned ids as one string, so a post being pinned or unpinned is the only thing that re-renders this.
    const pinned = useSessionStore(forumPostsStore, state =>
        (state.feeds[key]?.ids ?? NO_IDS)
            .filter(id => isPostPinned(state.posts[id]))
            .join(ID_SEPARATOR),
    )
    // Likewise the closed ones. A pinned post stays at the top, and a search has one list.
    const closed = useSessionStore(forumPostsStore, state =>
        query.name
            ? ''
            : (state.feeds[key]?.ids ?? NO_IDS)
                  .filter(id => {
                      const post = state.posts[id]
                      return isPostClosed(post) && !isPostPinned(post)
                  })
                  .join(ID_SEPARATOR),
    )
    // The first page, once per query.
    // biome-ignore lint/correctness/useExhaustiveDependencies: `key` stands for the channel and query
    useEffect(() => {
        loadForumPage(session, channelId, query)
    }, [session, key])

    const pinnedIds = pinned ? pinned.split(ID_SEPARATOR) : NO_IDS
    const closedIds = closed ? closed.split(ID_SEPARATOR) : NO_IDS
    const apart = new Set([...pinnedIds, ...closedIds])
    return {
        /** The pinned posts, then the other open ones. */
        ids: [
            ...pinnedIds,
            ...(feed?.ids ?? NO_IDS).filter(id => !apart.has(id)),
        ],
        closedIds,
        pinnedCount: pinnedIds.length,
        hasMore: feed?.hasMore ?? true,
        /** Whether the first page is still on its way. */
        loading: feed === undefined || (feed.loading && feed.ids.length === 0),
        failed: feed?.failed ?? false,
        loadingMore: feed?.loading === true && feed.ids.length > 0,
        loadMore: () => loadForumPage(session, channelId, query),
        /** Fetches the query's posts again from the first page. */
        refresh: () => loadForumPage(session, channelId, query, true),
    }
}
