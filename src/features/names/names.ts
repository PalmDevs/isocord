import { useSessionStore } from '../../core/react'
import { computeChannelName } from '../../stores/channels/channelName'
import { nameWith } from '../../stores/relationships'
import { usersStore } from '../../stores/users'
import { sessionFriendNickOf, useFriendNickOf } from './friendNicknames'
import type { Session } from '../../core/session'
import type { Channel } from '../../stores/channels/channels'
import type { NameOf } from '../../stores/relationships'

// How users and conversations are named, the same way everywhere: server nickname, friend nickname, display name.

/** Returns how a place names users (NicknameUtils.getName), `guildId` undefined in DMs. Read from the session now. */
export const sessionNameOf = (
    session: Session,
    guildId: string | undefined,
): NameOf => nameWith(sessionFriendNickOf(session, guildId))

/** Returns `sessionNameOf`, as relationships and the setting change. */
export const useNameOf = (guildId: string | undefined): NameOf =>
    nameWith(useFriendNickOf(guildId))

/** Returns `computeChannelName`, read from the session now. A DM's people go by their friend nicknames. */
export const sessionChannelName = (
    session: Session,
    channel: Channel,
    prefixed = false,
): string =>
    computeChannelName(
        channel,
        session.get(usersStore).getState().users,
        sessionFriendNickOf(session, undefined),
        prefixed,
    )

/** useChannelName: `computeChannelName` as users, relationships and the channel change. '' without a channel. */
export function useChannelName(
    channel: Channel | undefined,
    prefixed = false,
): string {
    const friendNickOf = useFriendNickOf(undefined)
    // The name is derived inside the selector: other users changing re-renders nothing.
    return useSessionStore(usersStore, state =>
        channel
            ? computeChannelName(channel, state.users, friendNickOf, prefixed)
            : '',
    )
}
