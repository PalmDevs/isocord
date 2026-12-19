import { navigateRoot } from '../../../core/rootNavigation'

/** The member editor, opened from the members list with `MemberEditParams`. */
export const MEMBER_EDIT_ROUTE = 'serverSettingsMemberEdit'

export interface MemberEditParams {
    guildId: string
    userId: string
}

/** Opens the member editor from outside the navigator, such as the profile sheet. */
export const openMemberEdit = (guildId: string, userId: string) =>
    navigateRoot(MEMBER_EDIT_ROUTE, {
        guildId,
        userId,
    } satisfies MemberEditParams)
