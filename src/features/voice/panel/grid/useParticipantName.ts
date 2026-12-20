import { useSessionStore } from '../../../../core/react'
import { membersStore } from '../../../../stores/members'
import { usersStore } from '../../../../stores/users'
import { useNameOf } from '../../../names/names'

/** A user's name in the call's guild (NicknameUtils.getName): server nickname, friend nickname, display name. */
export function useParticipantName(
    userId: string,
    guildId: string | null,
): string {
    const user = useSessionStore(usersStore, state => state.users[userId])
    const nick = useSessionStore(membersStore, state =>
        guildId ? state.members[guildId]?.[userId]?.nick : undefined,
    )
    return useNameOf(guildId ?? undefined)(user, nick)
}
