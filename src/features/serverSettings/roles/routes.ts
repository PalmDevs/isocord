import type { ServerSettingsRouteParams } from '../routes'

/** The routes inside the roles page, over its list. */
export const ROLE_ROUTES = {
    edit: 'serverSettingsRoleEdit',
} as const

/** The params of the role editor (GuildSettingsRoleEdit). */
export interface RoleEditParams extends ServerSettingsRouteParams {
    roleId: string
}
