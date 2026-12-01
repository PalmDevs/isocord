import { useEffect, useState } from 'react'
import { ChannelType } from '../../../../core/discord/channelType'
import { canSendMessages } from '../../../../core/discord/permissions'
import { RelationshipType } from '../../../../core/discord/relationships'
import { useSession, useSessionStore } from '../../../../core/react'
import { channelsStore, isThread } from '../../../../stores/channels/channels'
import { guildsStore } from '../../../../stores/guilds'
import { useChannelPermissions } from '../../../../stores/permissions'
import { useRelationshipType } from '../../../../stores/relationships'
import { usersStore } from '../../../../stores/users'
import { guardOf } from './guardOf'
import type { Guard } from './guardOf'

/** The longest setTimeout takes. A timeout can last 28 days. */
const MAX_TIMER_MS = 2 ** 31 - 1

/** Returns what stands in for the chat input in a channel, until its deadline passes. */
export function useChatInputGuard(channelId: string): Guard | undefined {
    const session = useSession()
    const permissions = useChannelPermissions(channelId)
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const recipientId =
        channel?.type === ChannelType.DM
            ? (channel.recipient_ids?.[0] ?? '')
            : ''
    const recipient = useSessionStore(
        usersStore,
        state => state.users[recipientId],
    )
    const relationship = useRelationshipType(recipientId)
    const me = useSessionStore(usersStore, state => state.users[session.userId])
    const guild = useSessionStore(guildsStore, state =>
        channel?.guild_id ? state.guilds[channel.guild_id] : undefined,
    )
    const [now, setNow] = useState(Date.now)
    const guard = channel
        ? guardOf({
              channel,
              recipient,
              recipientBlocked: relationship === RelationshipType.BLOCKED,
              guild,
              me,
              permissions,
              canSend: canSendMessages(channel, permissions),
              thread: isThread(channel),
              now,
          })
        : undefined
    const deadline = guard && 'deadline' in guard ? guard.deadline : undefined
    // biome-ignore lint/correctness/useExhaustiveDependencies: a timer that was cut to its maximum starts again
    useEffect(() => {
        if (deadline === undefined) return
        const timer = setTimeout(
            () => setNow(Date.now()),
            Math.min(Math.max(deadline - Date.now(), 0), MAX_TIMER_MS),
        )
        return () => clearTimeout(timer)
    }, [deadline, now])
    return guard
}
