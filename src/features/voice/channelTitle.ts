import { useSessionStore } from '../../core/react'
import { channelsStore, isPrivate } from '../../stores/channels/channels'
import { sessionChannelName, useChannelName } from '../names/names'
import type { Session } from '../../core/session'

/**
 * Returns the name a call shows for its channel: a voice channel's name, a DM's user or a group DM's name or people
 * (computeChannelName). Empty for a channel that is not loaded.
 */
export function callChannelName(session: Session, channelId: string): string {
    const channel = session.get(channelsStore).getState().channels[channelId]
    if (!channel) return ''
    if (!isPrivate(channel)) return channel.name ?? ''
    return sessionChannelName(session, channel)
}

/** The hook of `callChannelName`: the call's title in the dock, the panel and the PIP. */
export function useCallChannelName(channelId: string | null): string {
    const channel = useSessionStore(channelsStore, state =>
        channelId ? state.channels[channelId] : undefined,
    )
    const name = useChannelName(
        channel && isPrivate(channel) ? channel : undefined,
    )
    if (!channel) return ''
    return isPrivate(channel) ? name : (channel.name ?? '')
}
