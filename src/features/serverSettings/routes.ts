import { navigateRoot } from '../../core/rootNavigation'

/**
 * The root stack routes of Server Settings (GuildSettingsSections). Each part registers its screens in its
 * folder's `screens.ts`. A part's inner routes, such as a role's editor, live in that folder.
 */
export const SERVER_SETTINGS_ROUTES = {
    landing: 'serverSettings',
    profile: 'serverSettingsProfile',
    channels: 'serverSettingsChannels',
    engagement: 'serverSettingsEngagement',
    access: 'serverSettingsAccess',
    boostPerks: 'serverSettingsBoostPerks',
    emoji: 'serverSettingsEmoji',
    stickers: 'serverSettingsStickers',
    members: 'serverSettingsMembers',
    roles: 'serverSettingsRoles',
    invites: 'serverSettingsInvites',
    safety: 'serverSettingsSafety',
    auditLog: 'serverSettingsAuditLog',
    bans: 'serverSettingsBans',
    community: 'serverSettingsCommunity',
    insights: 'serverSettingsInsights',
    template: 'serverSettingsTemplate',
} as const

export type ServerSettingsRoute =
    (typeof SERVER_SETTINGS_ROUTES)[keyof typeof SERVER_SETTINGS_ROUTES]

/** The params of every route here. */
export interface ServerSettingsRouteParams {
    guildId: string
}

/** GuildActionSheet's Settings button: GuildSettingsModal on its landing page. */
export const openServerSettings = (guildId: string) =>
    navigateRoot(SERVER_SETTINGS_ROUTES.landing, {
        guildId,
    } satisfies ServerSettingsRouteParams)
