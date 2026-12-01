import { RelationshipType } from '../../core/discord/relationships'
import { useSessionStore } from '../../core/react'
import { relationshipsStore } from '../../stores/relationships'
import { displayName, usersStore } from '../../stores/users'
import type { User } from '../../stores/users'

/** Returns the friends whose name or username has `query`, by name. */
export function useFriends(query: string): User[] {
    const byId = useSessionStore(relationshipsStore, state => state.byId)
    const users = useSessionStore(usersStore, state => state.users)
    const needle = query.trim().toLowerCase()
    return Object.values(byId)
        .flatMap(({ id, type }) => {
            const user = users[id]
            return type === RelationshipType.FRIEND &&
                user &&
                (user.username.toLowerCase().includes(needle) ||
                    displayName(user).toLowerCase().includes(needle))
                ? [user]
                : []
        })
        .sort((a, b) => displayName(a).localeCompare(displayName(b)))
}
