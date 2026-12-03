import { SERVER_SETTINGS_ROUTES } from '../routes'
import { MemberEditScreen } from './MemberEditScreen'
import { MembersScreen } from './MembersScreen'
import { MEMBER_EDIT_ROUTE } from './routes'
import type { ComponentType } from 'react'

/** The screens of this part, by route. */
export const screens: Record<string, ComponentType<any>> = {
    [SERVER_SETTINGS_ROUTES.members]: MembersScreen,
    [MEMBER_EDIT_ROUTE]: MemberEditScreen,
}
