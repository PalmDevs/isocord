import { useEffect, useRef, useState } from 'react'
import { logger } from '../../../../core/log'
import { useSession } from '../../../../core/react'
import { AUDIT_LOG_PAGE_SIZE, fetchAuditLog } from '../../../../stores/auditLog'
import { pageNames } from './changes/names'
import type { AuditLogEntry, AuditLogFilter } from '../../../../stores/auditLog'
import type { User } from '../../../../stores/users'

const log = logger('AuditLog')

/**
 * The entries of a server's audit log under `filter`, newest first, and every user they named so far (the
 * user filter's choices, as GuildSettingsAuditLogStore keeps them), with the names the pages gave. `entries` is undefined while the first page
 * loads. `loadMore` adds the next page. A new filter starts over.
 */
export function useAuditLog(guildId: string, filter: AuditLogFilter) {
    const session = useSession()
    const [entries, setEntries] = useState<AuditLogEntry[]>()
    const [users, setUsers] = useState<Record<string, User>>({})
    const [named, setNamed] = useState<Record<string, string>>({})
    const [loadingMore, setLoadingMore] = useState(false)
    const [done, setDone] = useState(false)
    const [failed, setFailed] = useState(false)
    /** The request in flight, so a page of an older filter is dropped. */
    const current = useRef(0)

    const load = async (held: AuditLogEntry[]) => {
        const request = ++current.current
        try {
            const page = await fetchAuditLog(
                session,
                guildId,
                filter,
                held.at(-1)?.id,
            )
            if (request !== current.current) return
            setEntries([...held, ...page.audit_log_entries])
            setUsers(known => ({
                ...known,
                ...Object.fromEntries(page.users.map(user => [user.id, user])),
            }))
            setNamed(known => ({ ...known, ...pageNames(page) }))
            setDone(page.audit_log_entries.length < AUDIT_LOG_PAGE_SIZE)
        } catch (error) {
            if (request !== current.current) return
            log.warn('Loading the audit log failed', error)
            setFailed(true)
            setDone(true)
            setEntries(held)
        } finally {
            if (request === current.current) setLoadingMore(false)
        }
    }

    // biome-ignore lint/correctness/useExhaustiveDependencies: a new filter starts over.
    useEffect(() => {
        setEntries(undefined)
        setDone(false)
        setFailed(false)
        void load([])
    }, [guildId, filter.userId, filter.action])

    const loadMore = () => {
        if (!entries || done || loadingMore) return
        setLoadingMore(true)
        void load(entries)
    }
    return { entries, users, named, loadingMore, failed, loadMore }
}
