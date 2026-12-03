import { SERVER_SETTINGS_ROUTES } from '../routes'
import { AuditLogScreen } from './auditLog/AuditLogScreen'
import { BansScreen } from './BansScreen'
import { SafetyScreen } from './SafetyScreen'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.safety]: SafetyScreen,
    [SERVER_SETTINGS_ROUTES.auditLog]: AuditLogScreen,
    [SERVER_SETTINGS_ROUTES.bans]: BansScreen,
}
