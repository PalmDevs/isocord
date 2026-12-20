import { RelationshipType } from '../../core/discord/relationships'
import { useSessionStore } from '../../core/react'
import { relationshipsStore } from '../../stores/relationships'
import { usersStore } from '../../stores/users'
import { useNameOf } from '../names/names'
import type { User } from '../../stores/users'

/** Returns the friends whose name, friend nickname included, or username has `query`, by name. */
export function useFriends(query: string): User[] {
    const byId = useSessionStore(relationshipsStore, state => state.byId)
    const users = useSessionStore(usersStore, state => state.users)
    const nameOf = useNameOf(undefined)
    const needle = query.trim().toLowerCase()
    return Object.values(byId)
        .flatMap(({ id, type }) => {
            const user = users[id]
            return type === RelationshipType.FRIEND &&
                user &&
                (user.username.toLowerCase().includes(needle) ||
                    nameOf(user).toLowerCase().includes(needle))
                ? [user]
                : []
        })
        .sort((a, b) => nameOf(a).localeCompare(nameOf(b)))
}
