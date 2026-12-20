import { Permission } from '../../../core/discord/permissions'
import { avatarUrl } from '../../../design/components/avatars/avatarUrl'
import { t } from '../../../i18n'
import { channelPermissions } from '../../../stores/permissions'
import { userTag } from '../../../stores/users'
import {
    accessMemberIds,
    accessRoles,
} from '../../channelSettings/permissions/accessRows'
import { isPrivateChannel } from '../../channelSettings/permissions/overwrites'
import { chatLink, WelcomeLinkAction } from '../links/chatLink'
import { systemSpans } from '../system/format'
import type { Channel } from '../../../stores/channels/channels'
import type { Guild } from '../../../stores/guilds'
import type { GuildChannel } from '../../channelSettings/permissions/useOverwriteChannel'
import type { RowContext } from './buildRows'
import type {
    Span,
    WelcomeAccess,
    WelcomeAction,
    WelcomeLink,
    WelcomeRow,
} from './rows'

/** ChannelAccessInfo: counts above this read "100+". */
const ACCESS_COUNT_MAX = 100

/** Request size of the owner's avatar (AvatarSizes.XSMALL). */
const OWNER_AVATAR_IMAGE_SIZE = 64

/** ChannelAccessInfo's "{count} Members" or "{count} Roles", "100+" past the limit. */
function accessCount(kind: 'member' | 'role', count: number): string {
    if (count > ACCESS_COUNT_MAX)
        return t(
            kind === 'member'
                ? 'channelPermissions.memberCountMax'
                : 'channelPermissions.roleCountMax',
            { count: ACCESS_COUNT_MAX },
        )
    const one = count === 1
    return t(
        kind === 'member'
            ? one
                ? 'channelPermissions.memberCount.one'
                : 'channelPermissions.memberCount.other'
            : one
              ? 'channelPermissions.roleCount.one'
              : 'channelPermissions.roleCount.other',
        { count },
    )
}

/**
 * ChannelAccessInfo: "Who can access:" over a card of the members and roles with access. The owner alone shows
 * their avatar and tag. A tap opens ChannelMembersActionSheet.
 */
function accessInfo(
    guild: Guild,
    channel: GuildChannel,
    context: RowContext,
): WelcomeAccess {
    const roles = accessRoles(guild, channel)
    const members = [guild.ownerId, ...accessMemberIds(guild, channel)]
    const owner = context.users[guild.ownerId]
    const base = {
        label: t('channelPermissions.whoCanAccessColon'),
        url: chatLink.welcome(channel.id, WelcomeLinkAction.access),
    }
    if (roles.length === 0 && members.length === 1 && owner)
        return {
            ...base,
            owner: {
                avatarUrl: avatarUrl(owner, OWNER_AVATAR_IMAGE_SIZE),
                // ChannelAccessInfo: getUserTag.
                name: userTag(owner),
                note: t('channelPermissions.onlyYou'),
            },
        }
    return {
        ...base,
        members: accessCount('member', members.length),
        roles: roles.length > 0 ? accessCount('role', roles.length) : undefined,
    }
}

/** LinkManageButtons' "Add members or roles", for a private channel under Manage Roles. */
function manageLinks(
    channelId: string,
    isPrivate: boolean,
    permissions: bigint,
): WelcomeLink[] {
    return isPrivate && permissions & Permission.MANAGE_ROLES
        ? [
              {
                  icon: 'members',
                  text: t('channelPermissions.addMembersOrRoles'),
                  url: chatLink.welcome(channelId, WelcomeLinkAction.addAccess),
              },
          ]
        : []
}

/** LinkManageButtons' "Edit channel" under Manage Channels: a secondary button here, a link in the reference. */
function manageActions(
    channelId: string,
    permissions: bigint,
): WelcomeAction[] {
    return permissions & Permission.MANAGE_CHANNELS
        ? [
              {
                  text: t('chat.beginning.editChannel'),
                  url: chatLink.welcome(channelId, WelcomeLinkAction.edit),
              },
          ]
        : []
}

/** The subtitle: the private line with the topic, the start line, or the missing history permission. */
function subtitleSpans(
    channel: Channel,
    isPrivate: boolean,
    canReadHistory: boolean,
    topicSpans: (topic: string) => Span[],
): Span[] {
    const name = channel.name ?? ''
    if (isPrivate)
        return [
            ...systemSpans({
                key: 'chat.beginning.privateChannel',
                values: { channelName: `#${name}`, topicHook: '' },
            }),
            ...(channel.topic ? topicSpans(channel.topic) : []),
        ]
    if (canReadHistory) return [{ text: t('chat.beginning.channel', { name }) }]
    return systemSpans({
        key: 'chat.beginning.noHistory',
        values: { channelName: name },
    })
}

/**
 * ChatBeginningRowGuildNonDefaultChannel: "Welcome to #channel!", the private lock and line with the topic, the
 * manage links and, for a private channel under Manage Channels, who can access it.
 */
export function guildWelcomeRow(
    channel: Channel,
    context: RowContext,
    topicSpans: (topic: string) => Span[],
): WelcomeRow {
    const guild = context.guild
    const guildChannel =
        guild && channel.guild_id ? (channel as GuildChannel) : undefined
    // isPrivateGuildChannel: @everyone's overwrite denies its access permissions.
    const isPrivate = guildChannel !== undefined && isPrivateChannel(channel)
    const permissions = channelPermissions(context.session, channel.id)
    const links = manageLinks(channel.id, isPrivate, permissions)
    const actions = manageActions(channel.id, permissions)
    return {
        type: 'welcome',
        key: 'welcome',
        // ChatBeginningRowIcon: the lock for a private channel.
        icon: isPrivate ? 'text-locked' : 'text',
        title: t('chat.beginning.title', { name: channel.name ?? '' }),
        subtitleSpans: subtitleSpans(
            channel,
            isPrivate,
            (permissions & Permission.READ_MESSAGE_HISTORY) !== 0n,
            topicSpans,
        ),
        links: links.length > 0 ? links : undefined,
        actions: actions.length > 0 ? actions : undefined,
        access:
            guild &&
            guildChannel &&
            isPrivate &&
            permissions & Permission.MANAGE_CHANNELS
                ? accessInfo(guild, guildChannel, context)
                : undefined,
    }
}
