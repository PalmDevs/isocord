/** The inner routes of the expression pages. */
export const EXPRESSION_ROUTES = {
    /** GuildSettingsStickerCreate: uploads a sticker, or edits the one in `stickerId`. */
    stickerForm: 'serverSettingsStickerForm',
} as const

export interface StickerFormParams {
    guildId: string
    stickerId?: string
}
