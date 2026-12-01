import { TEXT_CHANNEL_TYPES } from '../../../../core/discord/channelType'
import { Permission } from '../../../../core/discord/permissions'
import { compareSnowflakes } from '../../../../core/discord/snowflake'
import { useSession, useSessionStore } from '../../../../core/react'
import { channelsStore, isThread } from '../../../../stores/channels/channels'
import { can } from '../../../../stores/permissions'
import { readStatesStore } from '../../../../stores/readStates'

/**
 * ChatInputGuardReadonly's useNotice: the server's text channel written in last, of those the user can send in. The
 * onboarding channels it prefers (MemberActionUtils) are left out.
 */
export function useExploreChannel(
    channelId: string,
): { id: string; name: string } | undefined {
    const session = useSession()
    const id = useSessionStore(channelsStore, ({ channels, byGuild }) => {
        const guildId = channels[channelId]?.guild_id
        // Read without subscribing: a message elsewhere does not change where the notice leads.
        const { lastMessageIds } = session.get(readStatesStore).getState()
        let newest: string | undefined
        for (const other of (guildId && byGuild[guildId]) || []) {
            const channel = channels[other]
            if (
                channel &&
                TEXT_CHANNEL_TYPES.has(channel.type) &&
                !isThread(channel) &&
                compareSnowflakes(
                    lastMessageIds[other],
                    newest && lastMessageIds[newest],
                ) >= 0 &&
                can(
                    session,
                    other,
                    Permission.VIEW_CHANNEL | Permission.SEND_MESSAGES,
                )
            )
                newest = other
        }
        return newest
    })
    const name = useSessionStore(channelsStore, state =>
        id ? state.channels[id]?.name : undefined,
    )
    return id && name ? { id, name } : undefined
}
