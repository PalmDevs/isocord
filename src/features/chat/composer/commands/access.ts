import {
    allChannelsSentinel,
    CommandType,
    DISABLED_BY_DEFAULT_PERMISSIONS,
    IntegrationType,
    InteractionContextType,
} from '../../../../core/discord/commands'
import { Permission } from '../../../../core/discord/permissions'
import { RolePermission } from '../../../../core/discord/roles'
import { isPrivate, isThread } from '../../../../stores/channels/channels'
import type { Channel } from '../../../../stores/channels/channels'
import type {
    CommandPermissions,
    IndexApplication,
    IndexCommand,
} from '../../../../stores/commandIndex'

/** What decides whether the user may run a command in a channel. */
export interface AccessContext {
    channel: Channel
    /** The user's permission bits in the channel. Unused outside guilds. */
    permissions: bigint
    /** The user's roles in the channel's guild. */
    roleIds: string[]
    /** The channel is age-restricted: a thread's parent is (buildPermissionContext's allowNsfw). */
    nsfw: boolean
}

/** How the command's application is installed where it is offered. */
export interface Installs {
    guild: boolean
    user: boolean
    application?: IndexApplication
}

/** CommandPermissionUtils.computeAllowedForUser: the user's own entry, then any role's, then @everyone's. */
function allowedForUser(
    permissions: CommandPermissions | undefined,
    guildId: string,
    roleIds: string[],
): boolean | null {
    if (!permissions) return null
    if (permissions.user != null) return permissions.user
    let denied = false
    for (const roleId of roleIds) {
        const allowed = permissions.roles?.[roleId]
        if (allowed === true) return true
        if (allowed === false) denied = true
    }
    if (denied) return false
    return permissions.roles?.[guildId] ?? null
}

/** computeAllowedForChannel: the channel's entry (a thread's parent's), then that of every channel. */
function allowedForChannel(
    permissions: CommandPermissions | undefined,
    channel: Channel,
    guildId: string,
): boolean | null {
    const id = isThread(channel)
        ? (channel.parent_id ?? channel.id)
        : channel.id
    return (
        permissions?.channels?.[id] ??
        permissions?.channels?.[allChannelsSentinel(guildId)] ??
        null
    )
}

/** CommandPermissionContext.computeCommandContextType: a guild, a DM with the application's bot, or another DM. */
function contextType(channel: Channel, botId: string | undefined): number {
    if (!isPrivate(channel)) return InteractionContextType.GUILD
    const [recipient] = channel.recipient_ids ?? []
    return channel.recipient_ids?.length === 1 && recipient === botId
        ? InteractionContextType.BOT_DM
        : InteractionContextType.PRIVATE_CHANNEL
}

/** Whether the command may run in the channel's context: its `contexts`, or the older `dm_permission`. */
function allowedInContext(
    command: IndexCommand,
    channel: Channel,
    botId: string | undefined,
): boolean {
    const type = contextType(channel, botId)
    if (command.contexts != null) return command.contexts.includes(type)
    if (
        command.dm_permission === false &&
        type === InteractionContextType.BOT_DM
    )
        return false
    return type !== InteractionContextType.PRIVATE_CHANNEL
}

/** The user's own, role and default permissions, after the channel allowed the command. */
function allowedByMember(
    command: IndexCommand,
    { permissions, roleIds }: AccessContext,
    installs: Installs,
    guildId: string,
): boolean {
    const own = allowedForUser(command.permissions, guildId, roleIds)
    if (own !== null) return own
    const application = installs.application?.permissions
    if (allowedForUser(application, guildId, roleIds) === false) return false
    const defaults = command.default_member_permissions
    if (defaults == null) return true
    if (defaults === DISABLED_BY_DEFAULT_PERMISSIONS) return false
    const needed = BigInt(defaults)
    return (permissions & needed) === needed
}

/** CommandPermissionUtils.hasAccess for an application's command of `type` (permissionContext.commandTypes). */
export function hasAccess(
    command: IndexCommand,
    context: AccessContext,
    installs: Installs,
    type: number = CommandType.CHAT,
): boolean {
    const { channel, permissions } = context
    if (command.type !== type) return false
    if (command.nsfw && !context.nsfw) return false
    if (!allowedInContext(command, channel, installs.application?.bot_id))
        return false
    const guildId = channel.guild_id
    if (!guildId) return true
    if (permissions & Permission.ADMINISTRATOR) return true
    if (
        installs.user &&
        command.integration_types?.includes(IntegrationType.USER_INSTALL)
    )
        return true
    const base = (permissions & RolePermission.USE_APPLICATION_COMMANDS) !== 0n
    if (!base && installs.guild) return false
    const inChannel = allowedForChannel(command.permissions, channel, guildId)
    if (inChannel === false) return false
    if (
        inChannel === null &&
        allowedForChannel(
            installs.application?.permissions,
            channel,
            guildId,
        ) === false
    )
        return false
    return allowedByMember(command, context, installs, guildId)
}
