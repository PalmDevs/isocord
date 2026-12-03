import { SERVER_SETTINGS_ROUTES } from '../routes'
import { BoostPerksScreen } from './BoostPerksScreen'
import { CommunityScreen } from './CommunityScreen'
import { InsightsScreen } from './InsightsScreen'
import { TemplateScreen } from './TemplateScreen'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.boostPerks]: BoostPerksScreen,
    [SERVER_SETTINGS_ROUTES.community]: CommunityScreen,
    [SERVER_SETTINGS_ROUTES.insights]: InsightsScreen,
    [SERVER_SETTINGS_ROUTES.template]: TemplateScreen,
}
