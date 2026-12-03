import { SERVER_SETTINGS_ROUTES } from '../routes'
import { ChannelsScreen } from './ChannelsScreen'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.channels]: ChannelsScreen,
}
