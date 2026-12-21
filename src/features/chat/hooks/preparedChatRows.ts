import { ChannelType } from '../../../core/discord/channelType'
import { traced } from '../../../core/trace'
import { channelsStore } from '../../../stores/channels/channels'
import { threadsStore } from '../../../stores/channels/threads'
import { forumPostsStore } from '../../../stores/forumPosts'
import { guildsStore } from '../../../stores/guilds'
import { invitesStore, resolveInvite } from '../../../stores/invites'
import { membersStore } from '../../../stores/members'
import { messagesStore, PAGE_SIZE } from '../../../stores/messages/messages'
import { readStatesStore } from '../../../stores/readStates'
import {
    friendNickname,
    relationshipsStore,
} from '../../../stores/relationships'
import { userProfilesStore } from '../../../stores/userProfiles'
import { usersStore } from '../../../stores/users'
import { voiceStatesStore } from '../../../stores/voiceStates'
import { friendNicknamesStore } from '../../names/friendNicknames'
import { canReact, messageSwipeActions } from '../longPress/actions'
import { componentInteractionsStore } from '../messageComponents/interactionStore'
import { pollStateStore } from '../polls/pollState'
import { nextPollChange } from '../polls/pollTime'
import {
    buildRows,
    buildRowsIncrementally,
    hiddenReasonOf,
} from '../rows/buildRows'
import { encodeRows } from '../rows/rowEncoder'
import { callParticipantIds, isInDmCall } from '../system/callInputs'
import type { Session } from '../../../core/session'
import type { Channel } from '../../../stores/channels/channels'
import type { ChannelMessages } from '../../../stores/messages/messageTypes'
import type { Relationship } from '../../../stores/relationships'
import type { RowContext } from '../rows/buildRows'
import type { CallInputs } from '../system/callInputs'

export interface ChatRowInputs
    extends Pick<
        RowContext,
        | 'session'
        | 'channel'
        | 'ackedId'
        | 'channels'
        | 'guild'
        | 'guilds'
        | 'members'
        | 'users'
        | 'threads'
        | 'threadMessages'
        | 'polls'
        | 'invites'
        | 'interactions'
        | 'componentsDisabled'
        | 'forumPostStarter'
        | 'dmProfile'
    > {
    messages: ChannelMessages | undefined
    swipeOpensDetails: boolean | undefined
    /** Bumped when a poll's time-left label changes or it ends. */
    pollClock: number
    relationships: Record<string, Relationship>
    /** Whether friend nicknames show in servers too (Settings, Chat). */
    friendNicknamesInServers: boolean
    /** The shown channel's call: who is connected, ids joined by commas, and whether we are in a DM call. */
    call: CallInputs
}

/** Spare JS time held for input and frame work. */
const IDLE_ROW_MARGIN_MS = 3

/** Returns the other user of a 1:1 DM, whose welcome row shows their mutual servers. */
export const dmRecipientId = (channel: Channel | undefined) =>
    channel?.type === ChannelType.DM ? channel.recipient_ids?.[0] : undefined

/** The ids the rows mention that the client does not hold, to fetch after the build. */
interface UnknownIds {
    channels: Set<string>
    users: Set<string>
}

const noUnknownIds = (): UnknownIds => ({
    channels: new Set(),
    users: new Set(),
})

function rowContext(inputs: ChatRowInputs, unknown: UnknownIds): RowContext {
    const {
        session,
        channel,
        swipeOpensDetails,
        relationships,
        friendNicknamesInServers,
        call,
    } = inputs
    return {
        ...inputs,
        callParticipants: id => (id === channel?.id ? call.participants : ''),
        inDmCall: () => call.inDmCall,
        canReact: message => canReact(session, message),
        swipeActions: swipeOpensDetails
            ? undefined
            : messageSwipeActions(session, channel),
        onUnknownChannel: id => unknown.channels.add(id),
        onUnknownUser: id => unknown.users.add(id),
        // The store changes after the build, not while React renders it.
        resolveInvite: code =>
            queueMicrotask(() => void resolveInvite(session, code)),
        hiddenReason: userId => hiddenReasonOf(relationships[userId]),
        friendNickname: userId =>
            friendNickname(
                relationships,
                userId,
                channel?.guild_id,
                friendNicknamesInServers,
            ),
    }
}

/** Encodes the chat's rows. Message rows built before, by the chat or `prepareChatRows`, are reused. */
export function chatRowsFor(inputs: ChatRowInputs) {
    return traced('js:chat:build-rows', () => {
        const unknown = noUnknownIds()
        const json = encodeRows(
            buildRows(inputs.messages, rowContext(inputs, unknown)),
        )
        // The soonest time a shown poll's label changes or it ends.
        const pollChange = Math.min(
            ...(inputs.messages?.messages ?? []).map(message =>
                message.poll
                    ? (nextPollChange(message.poll) ?? Infinity)
                    : Infinity,
            ),
        )
        return { json, unknown, pollChange }
    })
}

function readInputs(
    session: Session,
    channelId: string,
    swipeOpensDetails: boolean,
): ChatRowInputs {
    const { channels } = session.get(channelsStore).getState()
    const { guilds } = session.get(guildsStore).getState()
    const channel = channels[channelId]
    const guildId = channel?.guild_id
    const recipientId = dmRecipientId(channel)
    const { active, mostRecent } = session.get(threadsStore).getState()
    const { polls, clock } = session.get(pollStateStore).getState()
    return {
        session,
        channel,
        messages: session.get(messagesStore).getState().channels[channelId],
        ackedId: session.get(readStatesStore).getState().acks[channelId],
        swipeOpensDetails,
        channels,
        guilds,
        guild: guildId ? guilds[guildId] : undefined,
        members: guildId
            ? session.get(membersStore).getState().members[guildId]
            : undefined,
        users: session.get(usersStore).getState().users,
        threads: active,
        threadMessages: mostRecent,
        polls,
        invites: session.get(invitesStore).getState().invites,
        pollClock: clock,
        interactions: session.get(componentInteractionsStore).getState(),
        forumPostStarter: session.get(forumPostsStore).getState().firstMessages[
            channelId
        ],
        relationships: session.get(relationshipsStore).getState().byId,
        friendNicknamesInServers: friendNicknamesStore.getState().inServers,
        dmProfile: recipientId
            ? session.get(userProfilesStore).getState().profiles[recipientId]
            : undefined,
        call: {
            participants: callParticipantIds(
                session.get(voiceStatesStore).getState(),
                channelId,
            ),
            inDmCall: isInDmCall(
                session.get(voiceStatesStore).getState(),
                session.userId,
            ),
        },
    }
}

/**
 * Builds the selected channel's message rows during idle slices. Opening the chat then reuses them and rebuilds
 * only rows whose data changed since.
 */
export function prepareChatRows(
    session: Session,
    channelId: string,
    swipeOpensDetails: boolean,
): () => void {
    let idle: number | undefined
    let work: ReturnType<typeof buildRowsIncrementally> | undefined
    let built: ChannelMessages | undefined
    function schedule() {
        idle ??= requestIdleCallback(run)
    }
    function run(deadline: IdleDeadline) {
        idle = undefined
        if (deadline.timeRemaining() <= IDLE_ROW_MARGIN_MS) {
            schedule()
            return
        }
        if (!work) {
            const inputs = readInputs(session, channelId, swipeOpensDetails)
            const count = inputs.messages?.messages.length ?? 0
            if (
                !inputs.channel ||
                count === 0 ||
                count > PAGE_SIZE ||
                inputs.messages === built
            )
                return
            built = inputs.messages
            work = buildRowsIncrementally(
                inputs.messages,
                rowContext(inputs, noUnknownIds()),
            )
        }
        const generator = work
        const done = traced('js:chat:prepare-rows', () => {
            let step = generator.next()
            while (!step.done && deadline.timeRemaining() > IDLE_ROW_MARGIN_MS)
                step = generator.next()
            return step.done
        })
        if (done) work = undefined
        // Continues the build, or catches history that changed during it.
        schedule()
    }
    schedule()
    // History can arrive, or change, before the first gesture.
    const unsubscribe = session.get(messagesStore).subscribe(schedule)
    return () => {
        if (idle !== undefined) cancelIdleCallback(idle)
        unsubscribe()
    }
}
