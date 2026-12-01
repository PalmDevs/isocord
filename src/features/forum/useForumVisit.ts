import { useEffect, useState } from 'react'
import { useAppState } from 'react-native'
import { snowflakeFromTimestamp } from '../../core/discord/snowflake'
import { useSession, useSessionStore } from '../../core/react'
import { channelsStore } from '../../stores/channels/channels'
import { guildsStore } from '../../stores/guilds'
import { ackChannel, readStatesStore } from '../../stores/readStates'
import type { Session } from '../../core/session'

/** ReadState.ackMessageId: the forum's read marker, else the moment the user joined the server. */
function readMarker(session: Session, channelId: string): string {
    const ack = session.get(readStatesStore).getState().acks[channelId]
    if (ack) return ack
    const guildId = session.get(channelsStore).getState().channels[
        channelId
    ]?.guild_id
    const joinedAt =
        guildId && session.get(guildsStore).getState().guilds[guildId]?.joinedAt
    return snowflakeFromTimestamp(joinedAt ? Date.parse(joinedAt) : Date.now())
}

/**
 * Marks the forum read while the user looks at its posts (useForumActiveThreadIds' ACK_FORUM_ACTIVE_THREADS).
 * Returns the read marker from before this visit (ReadState.ackMessageIdAtChannelSelect). A visit lasts while the
 * panel is open, so a post opened over the forum does not end it. Updated while rendering, so no frame lags it.
 */
export function useForumVisit(
    channelId: string,
    {
        open,
        looking,
    }: {
        open: boolean
        /** The posts are loaded and the forum is on screen. */
        looking: boolean
    },
): string {
    const session = useSession()
    const [visit, setVisit] = useState(() => ({
        open,
        viewedId: readMarker(session, channelId),
    }))
    let { viewedId } = visit
    if (visit.open !== open) {
        if (open) viewedId = readMarker(session, channelId)
        setVisit({ open, viewedId })
    }
    const reading = useAppState() === 'active' && looking
    const newestId = useSessionStore(
        readStatesStore,
        state => state.lastMessageIds[channelId],
    )
    useEffect(() => {
        if (reading && newestId) ackChannel(session, channelId)
    }, [session, channelId, reading, newestId])
    return viewedId
}
