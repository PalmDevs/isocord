import { EditProfileScreen } from './EditProfileScreen'
import { EDIT_PROFILE_ROUTE } from './routes'
import type { Feature } from '../../core/feature'

export { openEditProfile } from './routes'

/** Profile customization: the main profile and the per-server profiles, opened from your own profile. */
export const profileEditorFeature: Feature = {
    name: 'profileEditor',
    screens: { [EDIT_PROFILE_ROUTE]: EditProfileScreen },
}
