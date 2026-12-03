import { SERVER_SETTINGS_ROUTES } from '../routes'
import { RoleEditScreen } from './RoleEditScreen'
import { RolesScreen } from './RolesScreen'
import { ROLE_ROUTES } from './routes'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.roles]: RolesScreen,
    [ROLE_ROUTES.edit]: RoleEditScreen,
}
