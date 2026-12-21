import { useEffect, useMemo } from 'react'
import {
    useSession,
    useSessionReady,
    useSessionStore,
} from '../../../core/react'
import { channelsStore } from '../../../stores/channels/channels'
import { loadLinkedChannels } from '../../../stores/channels/linkedChannels'
import { threadsStore } from '../../../stores/channels/threads'
import { guildsStore } from '../../../stores/guilds'
import { invitesStore } from '../../../stores/invites'
import { subscribeToGuild } from '../../../stores/memberList'
import { membersStore, requestMembers } from '../../../stores/members'
import { loadMentionedUsers } from '../../../stores/mentionedUsers'
import { messagesStore } from '../../../stores/messages/messages'
import {
    loadMessages,
    refreshExpiredHistory,
} from '../../../stores/messages/messageWindows'
import { relationshipsStore } from '../../../stores/relationships'
import {
    fetchUserProfile,
    userProfilesStore,
} from '../../../stores/userProfiles'
import { usersStore } from '../../../stores/users'
import { voiceStatesStore } from '../../../stores/voiceStates'
import { useForumFirstMessage } from '../../forum/useForumPost'
import { useFriendNicknamesInServers } from '../../names/friendNicknames'
import {
    clearFailedInteractions,
    componentInteractionsStore,
} from '../messageComponents/interactionStore'
import { useComponentsDisabled } from '../messageComponents/useComponentsDisabled'
import { pollStateStore, refreshPollsAt } from '../polls/pollState'
import { callParticipantIds, isInDmCall } from '../system/callInputs'
import { chatRowsFor, dmRecipientId, prepareChatRows } from './preparedChatRows'

/** Loads and watches a channel's history, and what its guild needs to show it. `visible`: the user sees the chat. */
export function useChatHistory(channelId: string, visible: boolean) {
    const session = useSession()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const guildId = channel?.guild_id
    const messages = useSessionStore(
        messagesStore,
        state => state.channels[channelId],
    )
    // Cached or pre-reconnect history is shown at once and refreshed in the background.
    const needsLoad = messages === undefined || messages.stale === true
    useEffect(() => {
        if (needsLoad) loadMessages(session, channelId)
    }, [session, channelId, needsLoad])
    // InteractionStore.handleChannelSelect: opening a chat forgets failed interactions.
    useEffect(() => {
        if (channelId) clearFailedInteractions(session)
    }, [session, channelId])
    // MessageManager CHANNEL_SELECT: a chat coming into view drops history with expired attachment URLs.
    useEffect(() => {
        if (visible) refreshExpiredHistory(session, channelId)
    }, [session, channelId, visible])
    // Large servers only send live events for guilds the client has subscribed to, per gateway session
    // (GuildSubscriptionsStore.handleChannelSelect). Asked for again after a reconnect with the guild's member lists.
    useEffect(() => {
        if (guildId) subscribeToGuild(session, guildId)
    }, [session, guildId])
    const loadedCount = messages?.messages.length ?? 0
    // History from REST lacks member data, so fetch it.
    useEffect(() => {
        if (!guildId || loadedCount === 0) return
        const loaded =
            session.get(messagesStore).getState().channels[channelId]
                ?.messages ?? []
        requestMembers(
            session,
            guildId,
            loaded.map(message => message.author.id),
        )
    }, [session, channelId, guildId, loadedCount])
    return { channel, messages }
}

type History = ReturnType<typeof useChatHistory>

/** Schedules data-only work for the selected chat while the list is active. */
export function usePrepareChatRows(
    channelId: string | undefined,
    swipeOpensDetails: boolean,
) {
    const session = useSession()
    const ready = useSessionReady()
    // MainTabsNavigatorPanel: selected background channel preload.
    useEffect(() => {
        if (!ready || !channelId) return
        return prepareChatRows(session, channelId, swipeOpensDetails)
    }, [session, ready, channelId, swipeOpensDetails])
}

/** The chat's rows as the JSON the native list takes. */
export function useChatRows({
    channel,
    messages,
    ackedId,
    swipeOpensDetails,
}: History & { ackedId?: string; swipeOpensDetails?: boolean }) {
    const session = useSession()
    const channels = useSessionStore(channelsStore, state => state.channels)
    const guildId = channel?.guild_id
    // Forwards from another server name it in their footer.
    const guilds = useSessionStore(guildsStore, state => state.guilds)
    const guild = useSessionStore(guildsStore, state =>
        guildId ? state.guilds[guildId] : undefined,
    )
    const members = useSessionStore(membersStore, state =>
        guildId ? state.members[guildId] : undefined,
    )
    const users = useSessionStore(usersStore, state => state.users)
    // Thread cards under messages that started a thread.
    const threads = useSessionStore(threadsStore, state => state.active)
    const threadMessages = useSessionStore(
        threadsStore,
        state => state.mostRecent,
    )
    // Answers picked, Show results: the poll rows follow them.
    const polls = useSessionStore(pollStateStore, state => state.polls)
    // Bumped when a poll's time-left label changes or it ends.
    const pollClock = useSessionStore(pollStateStore, state => state.clock)
    // Invite links draw a card once the invite is fetched.
    const invites = useSessionStore(invitesStore, state => state.invites)
    // A forum post's first message from the post list, for its action bar before history reaches it.
    const forumPostStarter = useForumFirstMessage(channel?.id ?? '')
    // Messages of blocked and ignored users fold into groups.
    const relationships = useSessionStore(
        relationshipsStore,
        state => state.byId,
    )
    // Friend nicknames name authors and mentions in DMs, and in servers when the setting allows.
    const friendNicknamesInServers = useFriendNicknamesInServers()
    // A DM's welcome row lists the mutual servers of the other user, fetched with their profile once it shows
    // (ChatBeginningRowDM's maybeFetchUserProfile).
    const recipientId = dmRecipientId(channel)
    const dmProfile = useSessionStore(userProfilesStore, state =>
        recipientId ? state.profiles[recipientId] : undefined,
    )
    const showsWelcome = !!messages && !messages.loading && !messages.hasMore
    useEffect(() => {
        // fetchUserProfile logs its own failure.
        if (recipientId && showsWelcome)
            fetchUserProfile(session, recipientId).catch(() => {})
    }, [session, recipientId, showsWelcome])
    // Buttons and selects waiting on their interaction, failed ones, and select picks.
    const interactions = useSessionStore(
        componentInteractionsStore,
        state => state,
    )
    const componentsDisabled = useComponentsDisabled(channel?.id ?? '')
    // A call row shows who is in the call and offers to join while we are in none.
    const callParticipants = useSessionStore(voiceStatesStore, state =>
        channel ? callParticipantIds(state, channel.id) : '',
    )
    const inDmCall = useSessionStore(voiceStatesStore, state =>
        isInDmCall(state, session.userId),
    )
    // Keeps its identity: a JSON string prop of the native view.
    // A change elsewhere in these maps rebuilds cheaply: unchanged message rows are reused (rowMemo).
    const { json, unknown, pollChange } = useMemo(
        () =>
            chatRowsFor({
                messages,
                session,
                guild,
                guilds,
                members,
                users,
                channels,
                ackedId,
                channel,
                swipeOpensDetails,
                threads,
                threadMessages,
                polls,
                invites,
                pollClock,
                interactions,
                componentsDisabled,
                forumPostStarter,
                relationships,
                friendNicknamesInServers,
                dmProfile,
                call: { participants: callParticipants, inDmCall },
            }),
        [
            messages,
            session,
            guild,
            guilds,
            members,
            users,
            channels,
            ackedId,
            channel,
            swipeOpensDetails,
            threads,
            threadMessages,
            polls,
            invites,
            pollClock,
            interactions,
            componentsDisabled,
            forumPostStarter,
            relationships,
            friendNicknamesInServers,
            dmProfile,
            callParticipants,
            inDmCall,
        ],
    )
    useEffect(() => {
        if (Number.isFinite(pollChange)) refreshPollsAt(session, pollChange)
    }, [session, pollChange])
    // A fetched channel or user lands in its store, which rebuilds the rows.
    useEffect(() => {
        loadLinkedChannels(session, unknown.channels)
        loadMentionedUsers(session, unknown.users)
    }, [session, unknown])
    return json
}
