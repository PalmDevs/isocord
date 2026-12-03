/** The member editor, opened from the members list with `MemberEditParams`. */
export const MEMBER_EDIT_ROUTE = 'serverSettingsMemberEdit'

export interface MemberEditParams {
    guildId: string
    userId: string
}
