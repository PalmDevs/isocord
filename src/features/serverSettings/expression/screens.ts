import { SERVER_SETTINGS_ROUTES } from '../routes'
import { EmojiScreen } from './EmojiScreen'
import { EXPRESSION_ROUTES } from './routes'
import { StickerFormScreen } from './StickerFormScreen'
import { StickersScreen } from './StickersScreen'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.emoji]: EmojiScreen,
    [SERVER_SETTINGS_ROUTES.stickers]: StickersScreen,
    [EXPRESSION_ROUTES.stickerForm]: StickerFormScreen,
}
