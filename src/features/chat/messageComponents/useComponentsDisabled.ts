import { Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { channelsStore } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { useChannelPermissions } from '../../../stores/permissions'
import { canUnarchiveThread } from '../../channelSettings/threadActions'
import { useChatInputGuard } from '../composer/guard/useChatInputGuard'
import type { Guard } from '../composer/guard/guardOf'

/** The chat input's guards that keep components from being used too: no chat in the server, lurking, a timeout. */
const BLOCKING_GUARDS: ReadonlySet<Guard['kind']> = new Set([
    'lurking',
    'pendingMember',
    'timedOut',
    'claim',
    'phone',
    'email',
    'newMember',
    'newAccount',
])

/**
 * useShouldDisableInteractiveComponents: whether a channel's buttons and selects can't be used. The server keeps the
 * user from chatting, they lurk, are pending or timed out, or the thread is locked or can't be reopened by them.
 */
export function useComponentsDisabled(channelId: string): boolean {
    const session = useSession()
    const guard = useChatInputGuard(channelId)
    const permissions = useChannelPermissions(channelId)
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const pending = useSessionStore(guildsStore, state =>
        channel?.guild_id
            ? state.guilds[channel.guild_id]?.myPending === true
            : false,
    )
    if (pending || (guard && BLOCKING_GUARDS.has(guard.kind))) return true
    const metadata = channel?.thread_metadata
    // useIsThreadModerator: MANAGE_THREADS.
    if (metadata?.locked && !(permissions & Permission.MANAGE_THREADS))
        return true
    return (
        channel !== undefined &&
        metadata?.archived === true &&
        !canUnarchiveThread(session, channel)
    )
}
