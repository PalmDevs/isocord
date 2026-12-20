import { useEffect } from 'react'
import { useSession, useSessionStore } from '../../../core/react'
import { membersStore, requestMembers } from '../../../stores/members'
import { usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { accessMemberIds } from './accessRows'
import type { Guild } from '../../../stores/guilds'
import type { GuildChannel } from './useOverwriteChannel'

/**
 * Returns the members with access, the owner first, then by name (getExistingMembersRows' RowType order), and
 * their names. Fetches the members not loaded yet (useGetOrFetchChannelOverwriteUsers).
 */
export function useAccessMembers(guild: Guild, channel: GuildChannel) {
    const session = useSession()
    const users = useSessionStore(usersStore, state => state.users)
    const members = useSessionStore(
        membersStore,
        state => state.members[guild.id],
    )
    const memberIds = accessMemberIds(guild, channel)
    const name = useNameOf(guild.id)
    const nameOf = (id: string) => {
        const user = users[id]
        return user ? name(user, members?.[id]?.nick) : ''
    }
    const sortedIds = [
        guild.ownerId,
        ...memberIds.sort((a, b) =>
            nameOf(a).toLowerCase().localeCompare(nameOf(b).toLowerCase()),
        ),
    ]
    const idsKey = [guild.ownerId, ...memberIds].join()
    useEffect(() => {
        requestMembers(session, guild.id, idsKey.split(','))
    }, [session, guild.id, idsKey])
    return { sortedIds, nameOf }
}
