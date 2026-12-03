import { screens as channelsScreens } from './channels/screens'
import { screens as communityScreens } from './community/screens'
import { screens as expressionScreens } from './expression/screens'
import { screens as invitesScreens } from './invites/screens'
import { ServerSettingsScreen } from './landing/ServerSettingsScreen'
import { screens as membersScreens } from './members/screens'
import { screens as moderationScreens } from './moderation/screens'
import { screens as overviewScreens } from './overview/screens'
import { screens as rolesScreens } from './roles/screens'
import { SERVER_SETTINGS_ROUTES } from './routes'
import type { Feature } from '../../core/feature'

export { openServerSettings } from './routes'

/** Server Settings (GuildSettingsModal): the landing page and its parts. Opened from the server action sheet. */
export const serverSettingsFeature: Feature = {
    name: 'serverSettings',
    screens: {
        [SERVER_SETTINGS_ROUTES.landing]: ServerSettingsScreen,
        ...overviewScreens,
        ...channelsScreens,
        ...communityScreens,
        ...expressionScreens,
        ...membersScreens,
        ...invitesScreens,
        ...rolesScreens,
        ...moderationScreens,
    },
}
