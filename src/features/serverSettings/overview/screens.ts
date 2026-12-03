import { SERVER_SETTINGS_ROUTES } from '../routes'
import { AccessScreen } from './AccessScreen'
import { EngagementScreen } from './EngagementScreen'
import { ProfileScreen } from './ProfileScreen'
import { RulesScreen } from './RulesScreen'
import { RULES_ROUTE } from './routes'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.profile]: ProfileScreen,
    [SERVER_SETTINGS_ROUTES.engagement]: EngagementScreen,
    [SERVER_SETTINGS_ROUTES.access]: AccessScreen,
    [RULES_ROUTE]: RulesScreen,
}
