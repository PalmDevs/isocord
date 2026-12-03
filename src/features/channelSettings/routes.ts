import type { NavigationProp, ParamListBase } from '@react-navigation/native'

/** The root stack routes of the screens here. */
export const CHANNEL_SETTINGS_ROUTES = {
    editChannel: 'editChannel',
    duplicateChannel: 'duplicateChannel',
    createChannel: 'createChannel',
    createChannelMembers: 'createChannelMembers',
    customizeGroup: 'customizeGroup',
    channelRegion: 'channelRegion',
    channelInvites: 'channelInvites',
    channelPermissions: 'channelPermissions',
    permissionOverride: 'channelPermissionOverride',
} as const

/** The params of every route here. */
export interface ChannelRouteParams {
    channelId: string
}

/** PERMISSION_OVERRIDES: one role's or member's overwrite. */
export interface PermissionOverrideParams extends ChannelRouteParams {
    id: string
    /** An `OverwriteType`. */
    type: number
}

export interface CreateChannelRouteParams {
    guildId: string
    initialType?: number
    parentId?: string
}

/** The channel to create, from CreateChannelModal's first step. */
export interface CreateChannelMembersParams {
    guildId: string
    type: number
    name: string
    parentId?: string
}

type Navigation = Pick<NavigationProp<ParamListBase>, 'navigate'>

/** ChannelLongPressActionSheet's Edit Channel and Edit Category rows: ChannelSettingsOverview. */
export const openEditChannel = (navigation: Navigation, channelId: string) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.editChannel, { channelId })

/** ChannelLongPressActionSheet's Duplicate Channel row: CreateChannelModal with `cloneChannelId`. */
export const openDuplicateChannel = (
    navigation: Navigation,
    channelId: string,
) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.duplicateChannel, {
        channelId,
    })

/** GuildActionSheet's Create Channel / Create Category rows: CreateChannelModal. */
export const openCreateChannel = (
    navigation: Navigation,
    guildId: string,
    initialType?: number,
    parentId?: string,
) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.createChannel, {
        guildId,
        initialType,
        parentId,
    })

/** CreateChannelModal's ADD_MEMBERS step, for a private channel. */
export const openCreateChannelMembers = (
    navigation: Navigation,
    params: CreateChannelMembersParams,
) => navigation.navigate(CHANNEL_SETTINGS_ROUTES.createChannelMembers, params)

/** ChannelLongPressActionSheet's Customize Group row: showChatGDMCustomizeActionSheet. */
export const openEditGroup = (navigation: Navigation, channelId: string) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.customizeGroup, { channelId })

/** renderRegionOverride's row: ChannelSettingsChangeRTCRegion. */
export const openChannelRegion = (navigation: Navigation, channelId: string) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.channelRegion, { channelId })

/** renderCommonSettingsSection's Invites row: ChannelSettingsInstantInvites. */
export const openChannelInvites = (navigation: Navigation, channelId: string) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.channelInvites, { channelId })

/** renderPermissions' row: EasyChannelPermissionSettings. */
export const openChannelPermissions = (
    navigation: Navigation,
    channelId: string,
) =>
    navigation.navigate(CHANNEL_SETTINGS_ROUTES.channelPermissions, {
        channelId,
    })

/** The Advanced View's rows: ChannelSettingsPermissionsOverrides for a role or member. */
export const openPermissionOverride = (
    navigation: Navigation,
    params: PermissionOverrideParams,
) => navigation.navigate(CHANNEL_SETTINGS_ROUTES.permissionOverride, params)
