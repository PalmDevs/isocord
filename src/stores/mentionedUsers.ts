import { ApiError } from '../core/api/rest'
import { logger } from '../core/log'
import { defineStore } from '../core/session'
import { fetchUser, usersStore } from './users'
import type { Session } from '../core/session'

const log = logger('MentionedUsers')

/** The wait after each user fetch. */
const FETCH_GAP_MS = 200
/** The fetches in a burst, followed by a longer wait. */
const BURST_SIZE = 5
/** The wait after a burst. */
const BURST_PAUSE_MS = 1000

interface Queue {
    /** Ids queued or fetched. A user that does not exist or is hidden is not asked for again. */
    asked: Set<string>
    waiting: string[]
    running: boolean
    /** Fetches made, for the burst pause. */
    fetched: number
}

/** The mentioned users the client does not hold, fetched one at a time. */
export const mentionedUsersStore = defineStore(
    'mentionedUsers',
    (): Queue => ({
        asked: new Set(),
        waiting: [],
        running: false,
        fetched: 0,
    }),
)

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** Fetches one queued user. A failure other than the API's answer is asked for again at the next build. */
async function resolveNext(session: Session, queue: Queue, id: string) {
    try {
        await fetchUser(session, id)
    } catch (error) {
        if (error instanceof ApiError) return
        log.warn(`Could not load mentioned user: ${error}`)
        queue.asked.delete(id)
    }
}

/** Fetches the queued users in order, never two at once. Stops when the gateway closes, as on an account switch. */
async function drain(session: Session, queue: Queue) {
    queue.running = true
    while (queue.waiting.length > 0) {
        if (session.gateway.state !== 'connected') {
            for (const id of queue.waiting) queue.asked.delete(id)
            queue.waiting = []
            break
        }
        await resolveNext(session, queue, queue.waiting.shift() as string)
        queue.fetched += 1
        await wait(
            queue.fetched % BURST_SIZE === 0 ? BURST_PAUSE_MS : FETCH_GAP_MS,
        )
    }
    queue.running = false
}

/**
 * Queues the mentioned users the client does not hold. Each is fetched once, 200 ms apart, with a 1 s pause after
 * every 5. A fetched user lands in the users store, which rebuilds the rows that mention it.
 */
export function loadMentionedUsers(session: Session, ids: Iterable<string>) {
    if (session.gateway.state !== 'connected') return
    const queue = session.get(mentionedUsersStore)
    const { users } = session.get(usersStore).getState()
    for (const id of ids) {
        if (users[id] || queue.asked.has(id)) continue
        queue.asked.add(id)
        queue.waiting.push(id)
    }
    if (!queue.running && queue.waiting.length > 0) void drain(session, queue)
}
