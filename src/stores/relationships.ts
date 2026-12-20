import { useShallow } from 'zustand/react/shallow'
import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../core/api/paths'
import { ApiError } from '../core/api/rest'
import { ChannelType } from '../core/discord/channelType'
import { RelationshipType } from '../core/discord/relationships'
import { useSessionStore } from '../core/react'
import { defineStore } from '../core/session'
import { channelsStore } from './channels/channels'
import { displayName } from './users'
import type { Session } from '../core/session'
import type { Channel } from './channels/channels'
import type { User } from './users'

export interface Relationship {
    id: string
    type: number
    /** Whether the current user ignores the user (`user_ignored`). */
    user_ignored?: boolean
    /** Sent with RELATIONSHIP_ADD. */
    user?: User
    /** RelationshipStore.isSpam: a request the server filed as spam. */
    is_spam_request?: boolean
    /** RelationshipStore.getNote: the personalized message of a friend request. */
    note?: string | null
    /** RelationshipStore.getNickname: the current user's own name for a friend. */
    nickname?: string | null
}

declare module '../core/gateway/events' {
    interface GatewayEvents {
        RELATIONSHIP_ADD: Relationship
        RELATIONSHIP_UPDATE: Relationship
        RELATIONSHIP_REMOVE: Relationship
    }
    interface ReadyPayload {
        relationships?: Relationship[]
    }
}

interface RelationshipsState {
    byId: Record<string, Relationship>
}

/** Relationships of the current user, from READY and RELATIONSHIP_ADD, _UPDATE and _REMOVE. */
export const relationshipsStore = defineStore('relationships', session => {
    const store = createStore<RelationshipsState>(() => ({ byId: {} }))
    const { dispatch } = session.gateway
    const put = (relationship: Relationship) =>
        store.setState(state => ({
            byId: { ...state.byId, [relationship.id]: relationship },
        }))

    const applyReady = (ready: { relationships?: Relationship[] }) =>
        store.setState({
            byId: Object.fromEntries(
                (ready.relationships ?? []).map(r => [r.id, r]),
            ),
        })
    dispatch.on('ISOCORD_READY_START', applyReady)
    dispatch.on('READY', applyReady)
    dispatch.on('RELATIONSHIP_ADD', put)
    dispatch.on('RELATIONSHIP_UPDATE', put)
    dispatch.on('RELATIONSHIP_REMOVE', payload =>
        store.setState(state => {
            const { [payload.id]: _removed, ...byId } = state.byId
            return { byId }
        }),
    )

    return store
})

/** RelationshipStore.isBlockedOrIgnored: whether the relationship hides a user's messages. */
export const isBlockedOrIgnored = (
    relationship: Relationship | undefined,
): boolean =>
    relationship?.type === RelationshipType.BLOCKED ||
    relationship?.user_ignored === true

/** Returns the relationship type with a user (RelationshipType), undefined when there is none. */
export const useRelationshipType = (userId: string): number | undefined =>
    useSessionStore(relationshipsStore, state => state.byId[userId]?.type)

/** Returns whether the current user ignores a user. */
export const useIsIgnored = (userId: string): boolean =>
    useSessionStore(
        relationshipsStore,
        state => state.byId[userId]?.user_ignored === true,
    )

/**
 * NicknameUtils.getNickname's friend part: a friend's nickname in a DM, `guildId` undefined. In a server only with
 * `inServers` (Settings, Chat). There the server nickname still comes first.
 */
export const friendNickname = (
    byId: Record<string, Relationship>,
    userId: string,
    guildId: string | undefined,
    inServers: boolean,
): string | undefined =>
    guildId && !inServers ? undefined : (byId[userId]?.nickname ?? undefined)

/** Names a user in one place: the server nickname `nick` first, then a friend nickname, then the display name. */
export type NameOf = (
    user: Pick<User, 'id' | 'username' | 'global_name'> | undefined,
    nick?: string | null,
) => string

/** NicknameUtils.getName, with the friend nicknames of one place (`friendNickname`). */
export const nameWith =
    (friendNickOf: (userId: string) => string | undefined): NameOf =>
    (user, nick) =>
        displayName(user, nick ?? (user ? friendNickOf(user.id) : undefined))

/** Returns the current user's nickname for a friend, undefined when there is none. */
export const useOwnFriendNickname = (userId: string): string | undefined =>
    useSessionStore(
        relationshipsStore,
        state => state.byId[userId]?.nickname ?? undefined,
    )

/** RelationshipActionCreators.updateRelationship: sets a friend's nickname, '' clears it. */
export const setFriendNickname = (
    session: Session,
    userId: string,
    nickname: string,
): Promise<void> =>
    session.rest.patch(Endpoint.userRelationship(userId), {
        body: { nickname },
    })

/** RelationshipActionCreators.blockUser: the gateway then reports the new relationship. */
export const blockUser = (session: Session, userId: string): Promise<void> =>
    session.rest.put(Endpoint.userRelationship(userId), {
        body: { type: RelationshipType.BLOCKED },
    })

/** RelationshipActionCreators.unblockUser (removeRelationship). */
export const unblockUser = (session: Session, userId: string): Promise<void> =>
    session.rest.delete(Endpoint.userRelationship(userId))

/** RelationshipActionCreators.ignoreUser. */
export const ignoreUser = (session: Session, userId: string): Promise<void> =>
    session.rest.put(Endpoint.ignoreUser(userId))

/** RelationshipActionCreators.unignoreUser. */
export const unignoreUser = (session: Session, userId: string): Promise<void> =>
    session.rest.delete(Endpoint.ignoreUser(userId))

const HTTP_NOT_FOUND = 404
/** AnalyticsSections.FRIENDS_ADD_FRIENDS_MODAL. */
const ADD_FRIENDS_LOCATION = 'Add Friends Modal'

/** Returns the current user's note about a user, '' when there is none. */
export async function fetchNote(
    session: Session,
    userId: string,
): Promise<string> {
    try {
        const { note } = await session.rest.get<{ note?: string }>(
            Endpoint.userNote(userId),
        )
        return note ?? ''
    } catch (error) {
        if (error instanceof ApiError && error.status === HTTP_NOT_FOUND)
            return ''
        throw error
    }
}

/** NoteActionCreators.updateNote. */
export const saveNote = (
    session: Session,
    userId: string,
    note: string,
): Promise<void> =>
    session.rest.put(Endpoint.userNote(userId), { body: { note } })

/** RelationshipActionCreators.sendRequest: a PUT with no type adds a friend or accepts an incoming request. */
export const sendFriendRequest = (
    session: Session,
    userId: string,
): Promise<void> =>
    session.rest.put(Endpoint.userRelationship(userId), { body: {} })

/** RelationshipActionCreators.acceptFriendRequest. `confirmStranger` answers INVALID_NO_CONFIRMATION. */
export const acceptFriendRequest = (
    session: Session,
    userId: string,
    confirmStranger = false,
): Promise<void> =>
    session.rest.put(Endpoint.userRelationship(userId), {
        body: { confirm_stranger_request: confirmStranger },
        context: { location: ADD_FRIENDS_LOCATION },
    })

/**
 * RelationshipActionCreators.sendRequest: a request by username, or by `username#discriminator`. `note` is its
 * personalized message.
 */
export const sendFriendRequestByTag = (
    session: Session,
    tag: string,
    note: string | undefined,
): Promise<void> => {
    const [username, discriminator] = tag.split('#')
    return session.rest.post(Endpoint.userRelationships, {
        body: {
            username,
            discriminator: discriminator ? Number(discriminator) : null,
            note,
        },
        context: { location: 'Search - Add Friend Search' },
    })
}

/** RelationshipActionCreators.clearPendingRelationships: ignores every incoming request. */
export const clearIncomingRequests = async (
    session: Session,
): Promise<void> => {
    await session.rest.delete(Endpoint.userRelationships, {
        query: { relationship_type: RelationshipType.PENDING_INCOMING },
    })
    session.get(relationshipsStore).setState(({ byId }) => ({
        byId: Object.fromEntries(
            Object.entries(byId).filter(
                ([, { type }]) => type !== RelationshipType.PENDING_INCOMING,
            ),
        ),
    }))
}

/** getPendingRelationshipIds: the users of a kind of request, newest first. Spam and ignored users are left out. */
export function pendingRequestIds(
    byId: Record<string, Relationship>,
    type: number,
): string[] {
    const incoming = type === RelationshipType.PENDING_INCOMING
    return Object.values(byId)
        .filter(
            relationship =>
                relationship.type === type &&
                !(
                    incoming &&
                    (relationship.is_spam_request || relationship.user_ignored)
                ),
        )
        .map(relationship => relationship.id)
        .reverse()
}

/** Returns the ids `pendingRequestIds` finds, as the store changes. */
export const usePendingRequestIds = (type: number): string[] =>
    useSessionStore(
        relationshipsStore,
        useShallow(state => pendingRequestIds(state.byId, type)),
    )

/** Returns how many ids `pendingRequestIds` finds, as the store changes. */
export const usePendingRequestCount = (type: number): number =>
    useSessionStore(
        relationshipsStore,
        state => pendingRequestIds(state.byId, type).length,
    )

/** InstantInviteActionCreators.createFriendInvite: returns the invite's code. */
export async function createFriendInvite(session: Session): Promise<string> {
    const { code } = await session.rest.post<{ code: string }>(
        Endpoint.friendInvites,
        { body: {}, context: { location: ADD_FRIENDS_LOCATION } },
    )
    return code
}

/** ChannelActionCreators.openPrivateChannel with several recipients: creates a group DM and returns its id. */
export async function createGroupDm(
    session: Session,
    userIds: string[],
): Promise<string> {
    const channel = await session.rest.post<Channel>(Endpoint.myChannels, {
        body: { recipients: userIds },
        context: { location: 'New Group DM' },
        retries: 3,
    })
    session.gateway.dispatch.emit('CHANNEL_CREATE', channel)
    return channel.id
}

/** RelationshipActionCreators.removeRelationship: unfriends or cancels a request. */
export const removeFriend = unblockUser

/** Returns the id of the DM with a user, creating it when none is known (`openPrivateChannel`). */
export async function openDmChannel(
    session: Session,
    userId: string,
): Promise<string> {
    const existing = Object.values(
        session.get(channelsStore).getState().channels,
    ).find(
        channel =>
            channel.type === ChannelType.DM &&
            channel.recipient_ids?.[0] === userId,
    )
    if (existing) return existing.id
    const channel = await session.rest.post<Channel>(Endpoint.myChannels, {
        body: { recipient_id: userId },
        retries: 3,
    })
    session.gateway.dispatch.emit('CHANNEL_CREATE', channel)
    return channel.id
}
