import { useEffect, useState } from 'react'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import type { Session } from '../../../core/session'

const log = logger('ServerSettings')

/**
 * Fetches a list that names the uploader of each item, which the gateway's lists lack. Fetches again when
 * `key` changes, a summary of the gateway's list.
 */
export function useUploaderList<T>(
    fetch: (session: Session, guildId: string) => Promise<T[]>,
    guildId: string,
    key: string | undefined,
): T[] | undefined {
    const session = useSession()
    const [items, setItems] = useState<T[]>()
    // biome-ignore lint/correctness/useExhaustiveDependencies: `key` only says when to fetch again
    useEffect(() => {
        let current = true
        fetch(session, guildId)
            .then(list => current && setItems(list))
            .catch(error => log.warn('Could not fetch the list', error))
        return () => {
            current = false
        }
    }, [fetch, session, guildId, key])
    return items
}
