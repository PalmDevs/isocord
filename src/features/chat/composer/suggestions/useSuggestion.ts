import { useEffect } from 'react'
import { useSession, useSessionStore } from '../../../../core/react'
import { channelsStore } from '../../../../stores/channels/channels'
import { guildsStore } from '../../../../stores/guilds'
import {
    membersStore,
    requestAutocompleteMembers,
} from '../../../../stores/members'
import { messagesStore } from '../../../../stores/messages/messages'
import { settingsStore } from '../../../../stores/settings/settingsStore'
import { usersStore } from '../../../../stores/users'
import { useFriendNickOf } from '../../../names/friendNicknames'
import { useComposer, useComposerState } from '../state/useComposer'
import { findSuggestion, MAX_RESULTS, MENTION } from './search'
import type { SearchScope, Suggestion } from './search'

/** The session's state the suggestions of the chat are searched in; null until the channel is known. */
export function useSearchScope(channelId: string): SearchScope | null {
    const session = useSession()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const channels = useSessionStore(channelsStore, state => state.channels)
    const byGuild = useSessionStore(channelsStore, state => state.byGuild)
    const guild = useSessionStore(guildsStore, state =>
        channel?.guild_id ? state.guilds[channel.guild_id] : undefined,
    )
    const members = useSessionStore(membersStore, state =>
        channel?.guild_id ? state.members[channel.guild_id] : undefined,
    )
    const users = useSessionStore(usersStore, state => state.users)
    const messages = useSessionStore(
        messagesStore,
        state => state.channels[channelId]?.messages,
    )
    const friendNickname = useFriendNickOf(channel?.guild_id)
    if (!channel) return null
    return {
        session,
        channelId,
        channel,
        channels,
        byGuild,
        guild,
        members,
        users,
        messages,
        friendNickname,
    }
}

/**
 * Asks the gateway for the members matching an `@` query typed in a server (queryChannelUsers); they arrive in the
 * members store. With nothing typed, the channel's recent authors are shown instead, and the gateway is only asked
 * when there are none.
 */
export function useMemberQuery(
    scope: SearchScope | null,
    query: string | undefined,
): void {
    const session = useSession()
    const guildId = scope?.channel.guild_id
    const hasRecentAuthors = !!scope?.messages?.some(
        message => scope.members?.[message.author.id],
    )
    useEffect(() => {
        if (!guildId || query === undefined) return
        if (query === '' && hasRecentAuthors) return
        requestAutocompleteMembers(session, guildId, query, MAX_RESULTS)
    }, [session, guildId, query, hasRecentAuthors])
}

/** Returns the suggestion for the text before the cursor: mentions, channels or emojis, or null. */
export function useSuggestion(): Suggestion | null {
    const { channelId } = useComposer()
    const text = useComposerState(state => state.text)
    const cursor = useComposerState(state =>
        state.selection.start === state.selection.end
            ? state.selection.start
            : -1,
    )
    const enabled = useSessionStore(
        settingsStore,
        state => state.textAndImages.expressionSuggestionsEnabled !== false,
    )
    const scope = useSearchScope(channelId)
    const mentionQuery =
        cursor >= 0
            ? MENTION.exec(text.slice(0, cursor))?.[1]?.toLocaleLowerCase()
            : undefined
    useMemberQuery(scope, mentionQuery)
    if (cursor < 0 || !scope) return null
    return findSuggestion(scope, text, cursor, enabled)
}

/**
 * The `@`, `#` and `:name` autocomplete of a text field in a channel, for the text before `caret`. No recent authors
 * are offered. `serverWide`: mentions are of the whole server, not only of who may see the channel.
 */
export function useFieldSuggestion(
    channelId: string,
    text: string,
    caret: number | null,
    serverWide: boolean,
): Suggestion | null {
    const found = useSearchScope(channelId)
    const scope = found && { ...found, messages: undefined }
    const mentionQuery =
        caret !== null
            ? MENTION.exec(text.slice(0, caret))?.[1]?.toLocaleLowerCase()
            : undefined
    useMemberQuery(scope, mentionQuery)
    if (caret === null || !scope) return null
    const suggestion = findSuggestion(scope, text, caret, false, serverWide)
    return suggestion && suggestion.items.length > 0 ? suggestion : null
}
