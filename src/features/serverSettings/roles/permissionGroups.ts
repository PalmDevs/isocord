import { Permission } from '../../../core/discord/permissions'
import { RolePermission } from '../../../core/discord/roles'

/** The bits a role's editor lists, by name. */
export const PERMISSION_BITS = { ...Permission, ...RolePermission }
export type PermissionName = keyof typeof PERMISSION_BITS

/**
 * PermissionUtils.generateGuildPermissionSpec: the permissions a role has switches for, in groups. Left out are the
 * conditional ones (Server Subscription Insights, Stage channels) and the experimental ones.
 */
export const PERMISSION_GROUPS = [
    {
        title: 'serverSettings.roles.group.general',
        permissions: [
            'VIEW_CHANNEL',
            'MANAGE_CHANNELS',
            'MANAGE_ROLES',
            'CREATE_GUILD_EXPRESSIONS',
            'MANAGE_GUILD_EXPRESSIONS',
            'VIEW_AUDIT_LOG',
            'VIEW_GUILD_ANALYTICS',
            'MANAGE_WEBHOOKS',
            'MANAGE_GUILD',
        ],
    },
    {
        title: 'serverSettings.roles.group.membership',
        permissions: [
            'CREATE_INSTANT_INVITE',
            'CHANGE_NICKNAME',
            'MANAGE_NICKNAMES',
            'KICK_MEMBERS',
            'BAN_MEMBERS',
            'MODERATE_MEMBERS',
        ],
    },
    {
        title: 'serverSettings.roles.group.text',
        permissions: [
            'SEND_MESSAGES',
            'SEND_MESSAGES_IN_THREADS',
            'CREATE_PUBLIC_THREADS',
            'CREATE_PRIVATE_THREADS',
            'EMBED_LINKS',
            'ATTACH_FILES',
            'ADD_REACTIONS',
            'USE_EXTERNAL_EMOJIS',
            'USE_EXTERNAL_STICKERS',
            'MENTION_EVERYONE',
            'MANAGE_MESSAGES',
            'PIN_MESSAGES',
            'BYPASS_SLOWMODE',
            'MANAGE_THREADS',
            'READ_MESSAGE_HISTORY',
            'SEND_TTS_MESSAGES',
            'SEND_VOICE_MESSAGES',
            'SEND_POLLS',
        ],
    },
    {
        title: 'serverSettings.roles.group.voice',
        permissions: [
            'CONNECT',
            'SPEAK',
            'STREAM',
            'USE_SOUNDBOARD',
            'USE_EXTERNAL_SOUNDS',
            'USE_VAD',
            'PRIORITY_SPEAKER',
            'MUTE_MEMBERS',
            'DEAFEN_MEMBERS',
            'MOVE_MEMBERS',
            'SET_VOICE_CHANNEL_STATUS',
        ],
    },
    {
        title: 'serverSettings.roles.group.apps',
        permissions: [
            'USE_APPLICATION_COMMANDS',
            'USE_EMBEDDED_ACTIVITIES',
            'USE_EXTERNAL_APPS',
        ],
    },
    {
        title: 'serverSettings.roles.group.events',
        permissions: ['CREATE_EVENTS', 'MANAGE_EVENTS'],
    },
    {
        title: 'serverSettings.roles.group.advanced',
        permissions: ['ADMINISTRATOR'],
    },
] as const satisfies {
    title: `serverSettings.roles.group.${string}`
    permissions: PermissionName[]
}[]
