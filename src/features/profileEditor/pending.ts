import { bannerUrl } from '../../core/discord/cdn'
import { avatarUrl } from '../../design/components/avatars/avatarUrl'
import { displayName } from '../../stores/users'
import type { ProfileChanges } from '../../stores/profileEdits'
import type { UserProfile } from '../../stores/userProfiles'
import type { User } from '../../stores/users'
import type { PickedIcon } from '../channelSettings/pickGroupIcon'
import type { ProfileView } from '../userProfile/useProfileView'

/** UserProfileSettingsStore's pending changes. Left out means unchanged, null means removed. */
export interface PendingProfile {
    /** The display name, or the server nickname. */
    name?: string
    pronouns?: string
    bio?: string
    avatar?: PickedIcon | null
    banner?: PickedIcon | null
    accentColor?: number | null
    /** null turns the theme off. */
    themeColors?: [number, number] | null
    /** The server tag shown, null for none. Main profile only. */
    primaryGuild?: User['primary_guild']
}

/** The fields as saved, which the form starts from. */
export interface SavedFields {
    name: string
    pronouns: string
    bio: string
    accentColor: number | null
    themeColors: [number, number] | undefined
    /** The server whose tag is shown, null for none. */
    primaryGuildId: string | null
}

const sameColors = (
    a: [number, number] | null | undefined,
    b: [number, number] | undefined,
) => a?.[0] === b?.[0] && a?.[1] === b?.[1]

/** Returns the saved text of the fields. A server's empty field falls back to the main profile. */
export function savedFields(
    user: User,
    profile: UserProfile | undefined,
    nick: string | null | undefined,
    guildId: string | undefined,
): SavedFields {
    const tag = user.primary_guild
    const primaryGuildId = tag?.identity_enabled
        ? (tag.identity_guild_id ?? null)
        : null
    if (guildId) {
        const server = profile?.guild_member_profile
        return {
            name: nick ?? '',
            pronouns: server?.pronouns ?? '',
            bio: server?.bio ?? '',
            accentColor: null,
            themeColors: server?.theme_colors,
            primaryGuildId,
        }
    }
    const main = profile?.user_profile
    return {
        name: user.global_name ?? '',
        pronouns: main?.pronouns ?? '',
        bio: main?.bio ?? profile?.user.bio ?? '',
        accentColor: profile?.user.accent_color ?? null,
        themeColors: main?.theme_colors,
        primaryGuildId,
    }
}

/** Returns the pending changes that differ from what is saved, as the save sends them. */
export function changesOf(
    pending: PendingProfile,
    saved: SavedFields,
    bio: (text: string) => string,
): ProfileChanges {
    const changes: ProfileChanges = {}
    if (pending.name !== undefined && pending.name !== saved.name)
        changes.name = pending.name
    if (pending.pronouns !== undefined && pending.pronouns !== saved.pronouns)
        changes.pronouns = pending.pronouns
    if (pending.bio !== undefined && pending.bio !== saved.bio)
        changes.bio = bio(pending.bio)
    if (pending.avatar !== undefined)
        changes.avatar = pending.avatar?.dataUri ?? null
    if (pending.banner !== undefined)
        changes.banner = pending.banner?.dataUri ?? null
    if (
        pending.accentColor !== undefined &&
        pending.accentColor !== saved.accentColor
    )
        changes.accentColor = pending.accentColor
    if (
        pending.themeColors !== undefined &&
        !sameColors(pending.themeColors, saved.themeColors)
    )
        changes.themeColors = pending.themeColors
    const primaryGuildId =
        pending.primaryGuild === undefined
            ? undefined
            : (pending.primaryGuild?.identity_guild_id ?? null)
    if (primaryGuildId !== undefined && primaryGuildId !== saved.primaryGuildId)
        changes.primaryGuildId = primaryGuildId
    return changes
}

/**
 * Returns the view with the pending changes drawn in, for the editor's header and the preview. A server's
 * cleared field shows the main profile's, as it will once saved.
 */
export function applyPending(
    view: ProfileView,
    pending: PendingProfile,
): ProfileView {
    const { user, profile, guildId } = view
    const main = profile?.user_profile
    const orNull = (text: string) => text.trim() || null
    const shownUser =
        pending.primaryGuild === undefined
            ? user
            : { ...user, primary_guild: pending.primaryGuild }
    const name =
        pending.name === undefined
            ? view.name
            : guildId
              ? displayName(user, orNull(pending.name))
              : displayName({ ...user, global_name: orNull(pending.name) })
    const mainBanner = main?.banner ?? profile?.user.banner
    return {
        ...view,
        user: shownUser,
        name,
        pronouns:
            pending.pronouns === undefined
                ? view.pronouns
                : pending.pronouns || (guildId ? main?.pronouns : undefined),
        bio:
            pending.bio === undefined
                ? view.bio
                : pending.bio ||
                  (guildId ? (main?.bio ?? profile?.user.bio) : undefined),
        themeColors:
            pending.themeColors === undefined
                ? view.themeColors
                : // A server without its own theme shows the main one.
                  (pending.themeColors ??
                  (guildId ? main?.theme_colors : undefined)),
        accentColor:
            pending.accentColor === undefined
                ? view.accentColor
                : pending.accentColor,
        ...avatarOf(view, pending.avatar),
        bannerUrl:
            pending.banner === undefined
                ? view.bannerUrl
                : pending.banner
                  ? () => pending.banner?.uri
                  : // A server's removed banner shows the main one.
                    size =>
                        guildId && mainBanner
                            ? bannerUrl(user.id, mainBanner, size)
                            : undefined,
    }
}

/** The avatar of the view with a pending one. A server's removed avatar shows the main one. */
function avatarOf(
    view: ProfileView,
    avatar: PickedIcon | null | undefined,
): Pick<ProfileView, 'avatarOverridden' | 'avatarUrl'> {
    if (avatar === undefined) return view
    if (avatar) return { avatarOverridden: true, avatarUrl: () => avatar.uri }
    if (view.guildId)
        return {
            avatarOverridden: false,
            avatarUrl: size => avatarUrl(view.user, size),
        }
    return {
        avatarOverridden: true,
        avatarUrl: size => avatarUrl({ ...view.user, avatar: null }, size),
    }
}

/** Returns whether the profile has its own avatar, pending or saved. A server's is its member avatar. */
export function hasOwnAvatar(view: ProfileView, pending: PendingProfile) {
    if (pending.avatar !== undefined) return pending.avatar !== null
    return view.guildId ? view.avatarOverridden : !!view.user.avatar
}

/** Returns whether the profile has its own banner, pending or saved. */
export function hasOwnBanner(view: ProfileView, pending: PendingProfile) {
    if (pending.banner !== undefined) return pending.banner !== null
    const { profile } = view
    return view.guildId
        ? !!profile?.guild_member_profile?.banner
        : !!(profile?.user_profile?.banner ?? profile?.user.banner)
}
