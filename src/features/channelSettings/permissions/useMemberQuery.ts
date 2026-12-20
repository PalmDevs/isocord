import { useEffect, useState } from 'react'
import { useSession } from '../../../core/react'
import {
    MEMBER_SEARCH_LIMIT,
    searchGuildMembers,
} from '../../../stores/members'
import type { Member } from '../../../stores/members'
import type { NameOf } from '../../../stores/relationships'
import type { User } from '../../../stores/users'

/** How long the query rests before the gateway is asked. */
const SEARCH_DEBOUNCE_MS = 300
/** How long to wait for the gateway's answer before showing what is known. */
const FETCH_TIMEOUT_MS = 5000

let nonceCounter = 0

/**
 * GuildUtils.requestMembers for a search field: asks the gateway for the members whose name starts with `query`.
 * Returns true until the answer (GUILD_MEMBERS_CHUNK with our nonce) arrives, so the list can show placeholders.
 */
export function useMemberQuery(guildId: string, query: string): boolean {
    const session = useSession()
    const needle = query.trim().toLowerCase()
    const [answered, setAnswered] = useState<string | null>(null)
    useEffect(() => {
        const nonce = `cp${++nonceCounter}`
        const done = () => setAnswered(needle)
        let off: (() => void) | undefined
        let timeout: ReturnType<typeof setTimeout> | undefined
        const debounce = setTimeout(() => {
            if (!searchGuildMembers(session, guildId, needle, nonce))
                return done()
            off = session.gateway.dispatch.on('GUILD_MEMBERS_CHUNK', chunk => {
                if (chunk.nonce === nonce) done()
            })
            timeout = setTimeout(done, FETCH_TIMEOUT_MS)
        }, SEARCH_DEBOUNCE_MS)
        return () => {
            clearTimeout(debounce)
            clearTimeout(timeout)
            off?.()
        }
    }, [session, guildId, needle])
    return answered !== needle
}

/**
 * Returns the loaded members whose name (`nameOf`) or username holds `query`, by name, at most
 * MEMBER_SEARCH_LIMIT.
 */
export function matchMembers(
    members: Record<string, Member> | undefined,
    users: Record<string, User | undefined>,
    query: string,
    skip: (userId: string) => boolean,
    nameOf: NameOf,
): string[] {
    const needle = query.trim().toLowerCase()
    return Object.entries(members ?? {})
        .flatMap(([id, member]) => {
            const user = users[id]
            if (!user || skip(id)) return []
            const name = nameOf(user, member.nick)
            const found =
                name.toLowerCase().includes(needle) ||
                user.username.toLowerCase().includes(needle)
            return found ? [{ id, name }] : []
        })
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, MEMBER_SEARCH_LIMIT)
        .map(match => match.id)
}
