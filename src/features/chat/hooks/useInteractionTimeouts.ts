import { useEffect } from 'react'
import { MessageFlag } from '../../../core/discord/messages'
import { snowflakeTimestamp } from '../../../core/discord/snowflake'
import { useSession, useSessionStore } from '../../../core/react'
import {
    messagesStore,
    timeOutInteraction,
} from '../../../stores/messages/messages'
import { INTERACTION_TIMEOUT } from '../rows/interaction'

/** The chat's deferred response that times out first, as `id:deadline`. Empty when there is none. */
function nextTimeout(
    messages: ReadonlyArray<{
        id: string
        flags?: number
        interactionTimedOut?: boolean
    }>,
): string {
    let next = ''
    let soonest = Number.POSITIVE_INFINITY
    for (const message of messages) {
        if (((message.flags ?? 0) & MessageFlag.LOADING) === 0) continue
        if (message.interactionTimedOut) continue
        const deadline = snowflakeTimestamp(message.id) + INTERACTION_TIMEOUT
        if (deadline < soonest) {
            soonest = deadline
            next = `${message.id}:${deadline}`
        }
    }
    return next
}

/**
 * Redraws a deferred response ("{app} is thinking...") as "The application did not respond" once its 15 minutes
 * pass while the chat is open (getInteractionTimeoutTimestamp, read on each render by the reference).
 */
export function useInteractionTimeouts(channelId: string): void {
    const session = useSession()
    const next = useSessionStore(messagesStore, state =>
        nextTimeout(state.channels[channelId]?.messages ?? []),
    )
    useEffect(() => {
        if (!next) return
        const [id = '', deadline = '0'] = next.split(':')
        const timer = setTimeout(
            () => timeOutInteraction(session, channelId, id),
            Math.max(0, Number(deadline) - Date.now()),
        )
        return () => clearTimeout(timer)
    }, [session, channelId, next])
}
