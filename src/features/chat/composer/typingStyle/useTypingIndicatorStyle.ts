import { memberCan, Permission } from '../../../../core/discord/permissions'
import { useSessionStore } from '../../../../core/react'
import { channelsStore, isThread } from '../../../../stores/channels/channels'
import { expressionsStore } from '../../../../stores/expressions'
import { guildsStore } from '../../../../stores/guilds'
import { membersStore } from '../../../../stores/members'
import { typingStore } from '../../../../stores/typing'
import { usersStore } from '../../../../stores/users'
import type { TypingIndicatorStyle } from '../../../../core/discord/typingIndicatorStyle'

const NO_ROLES: string[] = []

/**
 * Returns the typing indicator style of a lone, known typer, or null (TypingIndicator's config).
 * In a server, custom emojis from elsewhere need the typer's USE_EXTERNAL_EMOJIS, in a thread's parent for a
 * thread. Without it the style keeps its verb but not its emojis (getViewableCustomTypingIndicatorConfig).
 */
export function useTypingIndicatorStyle(
    channelId: string,
    userId: string | undefined,
): TypingIndicatorStyle | null {
    const style = useSessionStore(typingStore, state =>
        userId === undefined ? null : (state.styles[userId] ?? null),
    )
    // TypingText leaves out users the client doesn't know: no emojis without a name.
    const known = useSessionStore(usersStore, state =>
        userId === undefined ? false : state.users[userId] !== undefined,
    )
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const guildId = channel?.guild_id
    const source = useSessionStore(channelsStore, state =>
        channel && isThread(channel) && channel.parent_id
            ? state.channels[channel.parent_id]
            : channel,
    )
    const guild = useSessionStore(guildsStore, state =>
        guildId ? state.guilds[guildId] : undefined,
    )
    const roles = useSessionStore(membersStore, state =>
        guildId && userId ? state.members[guildId]?.[userId]?.roles : undefined,
    )
    const hasExternal = useSessionStore(expressionsStore, state => {
        if (!guildId || !style) return false
        const own = state.guilds[guildId]?.emojis
        return style.emojis.some(
            emoji =>
                emoji.id !== null && !own?.some(held => held.id === emoji.id),
        )
    })
    if (!style || !known) return null
    if (!guild || !userId || !hasExternal) return style
    const allowed = memberCan(
        guild,
        source,
        userId,
        roles ?? NO_ROLES,
        Permission.USE_EXTERNAL_EMOJIS,
    )
    return allowed ? style : { ...style, emojis: [] }
}
