import { useEffect, useRef, useState } from 'react'
import { logger } from '../../../../core/log'
import { useSession } from '../../../../core/react'
import { searchMembers } from '../../../../stores/memberSearch'
import { PAGE_SIZE, searchBody } from './filters'
import type {
    MemberCursor,
    SearchedMember,
} from '../../../../stores/memberSearch'
import type { MemberFilters } from './filters'

const log = logger('ServerSettings')

/** Wait for the typing to pause before asking. */
const QUERY_DEBOUNCE_MS = 300
/** Ours: the first page is asked again this often while the list sits at its top. */
const REFRESH_INTERVAL_MS = 30_000
/** The wait when the index isn't ready and the server names none. */
const MIN_INDEX_RETRY_MS = 2000

interface Page {
    rows: SearchedMember[]
    total: number
    /** Every match is loaded. */
    done: boolean
}

const cursorOf = (row: SearchedMember): MemberCursor | undefined =>
    row.member.user && {
        user_id: row.member.user.id,
        guild_joined_at: Date.parse(row.member.joined_at),
    }

/**
 * GuildMemberSafetyPageStore's search: the members matching `filters`, a page at a time. While the server indexes,
 * it asks again after the wait it names. `live` asks for the first page again every REFRESH_INTERVAL_MS.
 */
export function useMemberResults(
    guildId: string,
    filters: MemberFilters,
    live: boolean,
) {
    const session = useSession()
    const [page, setPage] = useState<Page>()
    const [indexing, setIndexing] = useState(false)
    const [failed, setFailed] = useState(false)
    const [generation, setGeneration] = useState(0)
    const loadingMore = useRef(false)

    // biome-ignore lint/correctness/useExhaustiveDependencies: a new generation asks again
    useEffect(() => {
        let cancelled = false
        let retry: ReturnType<typeof setTimeout> | undefined
        const run = async () => {
            try {
                const result = await searchMembers(
                    session,
                    guildId,
                    searchBody(filters, Date.now()),
                )
                if (cancelled) return
                if ('retryAfter' in result) {
                    setIndexing(true)
                    retry = setTimeout(
                        run,
                        Math.max(result.retryAfter * 1000, MIN_INDEX_RETRY_MS),
                    )
                    return
                }
                setIndexing(false)
                setFailed(false)
                setPage({
                    rows: result.members,
                    total: result.total,
                    done: result.members.length < PAGE_SIZE,
                })
            } catch (error) {
                if (cancelled) return
                log.warn('Could not search members', error)
                setFailed(true)
            }
        }
        const delay = setTimeout(run, QUERY_DEBOUNCE_MS)
        return () => {
            cancelled = true
            clearTimeout(delay)
            clearTimeout(retry)
        }
    }, [session, guildId, filters, generation])

    useEffect(() => {
        if (!live) return
        const timer = setInterval(
            () => setGeneration(value => value + 1),
            REFRESH_INTERVAL_MS,
        )
        return () => clearInterval(timer)
    }, [live])

    const loadMore = async () => {
        const last = page?.rows.at(-1)
        const after = last && cursorOf(last)
        if (!page || page.done || !after || loadingMore.current) return
        loadingMore.current = true
        try {
            const result = await searchMembers(
                session,
                guildId,
                searchBody(filters, Date.now(), after),
            )
            if ('retryAfter' in result) return
            const held = new Set(page.rows.map(row => row.member.user?.id))
            setPage({
                rows: [
                    ...page.rows,
                    ...result.members.filter(
                        row => !held.has(row.member.user?.id),
                    ),
                ],
                total: result.total,
                done: result.members.length < PAGE_SIZE,
            })
        } catch (error) {
            log.warn('Could not load more members', error)
        } finally {
            loadingMore.current = false
        }
    }

    /** Drops members a bulk action removed, which the index may still hold for a while. */
    const remove = (ids: ReadonlySet<string>) =>
        setPage(
            held =>
                held && {
                    ...held,
                    rows: held.rows.filter(
                        row => !ids.has(row.member.user?.id ?? ''),
                    ),
                    total: Math.max(0, held.total - ids.size),
                },
        )

    return {
        page,
        indexing,
        failed,
        loadMore,
        remove,
        refresh: () => setGeneration(value => value + 1),
    }
}
