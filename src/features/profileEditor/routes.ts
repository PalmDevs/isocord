import { navigateRoot } from '../../core/rootNavigation'

/** The root stack route of the profile editor. */
export const EDIT_PROFILE_ROUTE = 'editProfile'

export interface EditProfileRouteParams {
    /** Opens the per-server tab on this server. The main profile when left out. */
    guildId?: string
}

/** useOpenProfileSettings: the editor of the main profile, or of a server's profile. */
export const openEditProfile = (guildId?: string) =>
    navigateRoot(EDIT_PROFILE_ROUTE, {
        guildId,
    } satisfies EditProfileRouteParams)
