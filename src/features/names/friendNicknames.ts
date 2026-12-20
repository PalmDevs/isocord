import { useStore } from 'zustand'
import { createStore } from 'zustand/vanilla'
import { useSessionStore } from '../../core/react'
import native from '../../native/IsocordNotifications'
import { friendNickname, relationshipsStore } from '../../stores/relationships'
import type { Session } from '../../core/session'

/**
 * Isocord's own "Show friend nicknames in servers" (Settings, Chat). The reference shows them in DMs only.
 * Kept natively, so background notifications name people by it too.
 */
export const friendNicknamesStore = createStore(() => ({
    inServers: native.friendNicknamesInServers(),
}))

export function setFriendNicknamesInServers(inServers: boolean): void {
    native.setFriendNicknamesInServers(inServers)
    friendNicknamesStore.setState({ inServers })
}

/** Returns whether friend nicknames show in servers too. */
export const useFriendNicknamesInServers = (): boolean =>
    useStore(friendNicknamesStore, state => state.inServers)

export type FriendNickOf = (userId: string) => string | undefined

/** Returns the friend nicknames of a place (`friendNickname`), `guildId` undefined in DMs. Read from the session now. */
export function sessionFriendNickOf(
    session: Session,
    guildId: string | undefined,
): FriendNickOf {
    const { byId } = session.get(relationshipsStore).getState()
    const { inServers } = friendNicknamesStore.getState()
    return userId => friendNickname(byId, userId, guildId, inServers)
}

/** Returns `sessionFriendNickOf`, as relationships and the setting change. */
export function useFriendNickOf(guildId: string | undefined): FriendNickOf {
    const byId = useSessionStore(relationshipsStore, state => state.byId)
    const inServers = useFriendNicknamesInServers()
    return userId => friendNickname(byId, userId, guildId, inServers)
}
