import { Endpoint } from '../core/api/paths'
import { setMyGuildTag } from './guildActions'
import { fetchUserProfile } from './userProfiles'
import { usersStore } from './users'
import type { Session } from '../core/session'
import type { User } from './users'

/** A new image as a data URI, or null to remove it. */
type ImageChange = string | null

/** The fields of the profile form that changed. Left out means unchanged. */
export interface ProfileChanges {
    /** The display name, or the server nickname. Empty clears it. */
    name?: string
    pronouns?: string
    bio?: string
    avatar?: ImageChange
    banner?: ImageChange
    /** The banner colour, main profile only. */
    accentColor?: number | null
    /** null removes the theme. */
    themeColors?: [number, number] | null
    /** The server whose tag is shown, null for none. Main profile only. */
    primaryGuildId?: string | null
}

const orNull = (text: string) => (text.trim() ? text.trim() : null)

/** Returns `fields` without the undefined ones, or undefined when none is left. */
function defined<T extends object>(fields: T): Partial<T> | undefined {
    const entries = Object.entries(fields).filter(
        ([, value]) => value !== undefined,
    )
    return entries.length
        ? (Object.fromEntries(entries) as Partial<T>)
        : undefined
}

/**
 * saveProfileAndAccountChanges, saveProfileChanges and the server tag: the account (`/users/@me`), then the profile
 * (`/users/@me/profile`), then the tag. The fetch after shows the result.
 */
export async function saveMainProfile(
    session: Session,
    changes: ProfileChanges,
): Promise<void> {
    const account = defined({
        global_name:
            changes.name === undefined ? undefined : orNull(changes.name),
        avatar: changes.avatar,
    })
    if (account) {
        const user = await session.rest.patch<User>(Endpoint.me, {
            body: account,
        })
        session.get(usersStore).getState().upsert([user])
    }
    const profile = defined({
        pronouns: changes.pronouns,
        bio: changes.bio,
        banner: changes.banner,
        accent_color: changes.accentColor,
        theme_colors: changes.themeColors,
    })
    if (profile)
        await session.rest.patch(Endpoint.userProfile('@me'), { body: profile })
    // Clearing sends no server.
    if (changes.primaryGuildId !== undefined)
        await setMyGuildTag(
            session,
            changes.primaryGuildId ?? '',
            changes.primaryGuildId !== null,
        )
    await fetchUserProfile(session, session.userId)
}

/**
 * saveGuildIdentityChanges and saveProfileChanges with a server: the member (nickname and avatar), then the server
 * profile. An empty field falls back to the main profile.
 */
export async function saveGuildProfile(
    session: Session,
    guildId: string,
    changes: ProfileChanges,
): Promise<void> {
    const member = defined({
        nick: changes.name === undefined ? undefined : orNull(changes.name),
        avatar: changes.avatar,
    })
    if (member)
        await session.rest.patch(Endpoint.myGuildMember(guildId), {
            body: member,
        })
    const profile = defined({
        pronouns: changes.pronouns,
        bio: changes.bio,
        banner: changes.banner,
        theme_colors: changes.themeColors,
    })
    if (profile)
        await session.rest.patch(Endpoint.myGuildProfile(guildId), {
            body: profile,
        })
    await fetchUserProfile(session, session.userId, guildId)
}
