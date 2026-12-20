import { ChannelType } from '../../core/discord/channelType'
import { hasVerificationGate } from '../../core/discord/guild'
import { isRoleRequired } from '../../core/discord/permissions'
import { isForumPost } from '../../stores/channels/channels'
import {
    isGameInvitesChannel,
    isNsfwChannel,
    isSpoilerChannel,
} from '../../stores/channels/channelTraits'
import type { IconName } from '../../design/icons/Icon'
import type { Channel } from '../../stores/channels/channels'
import type { Guild } from '../../stores/guilds'

/** getSimpleChannelIconComponent: each type's icon, without traits. */
const CHANNEL_ICONS: Record<number, IconName> = {
    [ChannelType.GUILD_CATEGORY]: 'FolderIcon',
    [ChannelType.GUILD_TEXT]: 'TextIcon',
    [ChannelType.GUILD_FORUM]: 'ForumIcon',
    [ChannelType.GUILD_MEDIA]: 'ImageIcon',
    [ChannelType.GROUP_DM]: 'GroupIcon',
    [ChannelType.DM]: 'AtIcon',
    [ChannelType.GUILD_ANNOUNCEMENT]: 'AnnouncementsIcon',
    [ChannelType.GUILD_STAGE_VOICE]: 'StageIcon',
    [ChannelType.GUILD_VOICE]: 'VoiceNormalIcon',
    [ChannelType.GUILD_DIRECTORY]: 'HubIcon',
    [ChannelType.ANNOUNCEMENT_THREAD]: 'ThreadIcon',
    [ChannelType.PUBLIC_THREAD]: 'ThreadIcon',
    [ChannelType.PRIVATE_THREAD]: 'ThreadLockIcon',
}

/** getChannelIconComponent: a type's icon when NSFW, a spoiler channel or role-gated, in that order. */
const TRAIT_ICONS: Record<
    number,
    { nsfw: IconName; spoiler: IconName; locked: IconName }
> = {
    [ChannelType.GUILD_TEXT]: {
        nsfw: 'TextWarningIcon',
        spoiler: 'TextSpoilerIcon',
        locked: 'TextLockIcon',
    },
    [ChannelType.GUILD_FORUM]: {
        nsfw: 'ForumWarningIcon',
        spoiler: 'ForumSpoilerIcon',
        locked: 'ForumLockIcon',
    },
    [ChannelType.GUILD_MEDIA]: {
        nsfw: 'ImageWarningIcon',
        spoiler: 'ForumSpoilerIcon',
        locked: 'ImageLockIcon',
    },
    [ChannelType.GUILD_ANNOUNCEMENT]: {
        nsfw: 'AnnouncementsWarningIcon',
        spoiler: 'AnnouncementsSpoilerIcon',
        locked: 'AnnouncementsLockIcon',
    },
}

/** getChannelIconComponent: the lock icons of the vocal types. */
const VOCAL_LOCK_ICONS: Record<number, IconName> = {
    [ChannelType.GUILD_VOICE]: 'VoiceLockIcon',
    [ChannelType.GUILD_STAGE_VOICE]: 'StageLockIcon',
}

/** Returns the lock variant of a type's icon (CreateChannelModal's private channel icons). */
export function lockedChannelIcon(type: number): IconName {
    return (
        VOCAL_LOCK_ICONS[type] ?? TRAIT_ICONS[type]?.locked ?? channelIcon(type)
    )
}

/** getChannelIconComponent: a forum post's icon. */
const FORUM_POST_ICON: IconName = 'ChatIcon'

/** The icon a channel type is shown with, without traits (getSimpleChannelIconComponent). */
export function channelIcon(type: number): IconName {
    return CHANNEL_ICONS[type] ?? 'TextIcon'
}

export interface ChannelIconOptions {
    /** isRulesChannel: the book icon of the server's rules channel. */
    rules?: boolean
    /** The user can't connect: the channel list's voice and stage rows. */
    locked?: boolean
    /** ignoreTraits: no lock, NSFW or spoiler variants. */
    ignoreTraits?: boolean
}

/** What getChannelIconComponent reads from the stores. */
export interface ChannelIconSource {
    guild: Guild | undefined
    parent: Channel | undefined
}

/** getChannelIconComponent's voice and stage branches: the gate, then the user's lock, then the role lock. */
function vocalIcon(
    channel: Channel,
    lockIcon: IconName,
    { roleRequired, gated, locked }: VocalTraits,
): IconName {
    if (gated) return roleRequired ? 'LockIcon' : lockIcon
    if (locked) return 'LockIcon'
    if (roleRequired) return lockIcon
    if (channel.type === ChannelType.GUILD_VOICE) {
        if (isNsfwChannel(channel)) return 'VoiceWarningIcon'
        if (isSpoilerChannel(channel)) return 'VoiceNormalSpoilerIcon'
    }
    return channelIcon(channel.type)
}

interface VocalTraits {
    roleRequired: boolean
    gated: boolean
    locked: boolean
}

/** Returns a channel's icon with its traits (ChannelUtils.getChannelIconComponent). */
export function fullChannelIcon(
    channel: Channel,
    { guild, parent }: ChannelIconSource,
    { rules = false, locked = false, ignoreTraits = false }: ChannelIconOptions,
): IconName {
    if (isForumPost(channel, parent))
        return parent && isGameInvitesChannel(parent)
            ? 'ExperimentalLfgIcon'
            : FORUM_POST_ICON
    const traits = TRAIT_ICONS[channel.type]
    if (rules && traits) return 'BookCheckIcon'
    const gameInvites =
        channel.type === ChannelType.GUILD_FORUM &&
        isGameInvitesChannel(channel)
    const base = gameInvites ? 'ExperimentalLfgIcon' : channelIcon(channel.type)
    if (ignoreTraits) return base
    const roleRequired = guild !== undefined && isRoleRequired(guild, channel)
    const lockIcon = VOCAL_LOCK_ICONS[channel.type]
    if (lockIcon)
        return vocalIcon(channel, lockIcon, {
            roleRequired,
            gated: guild !== undefined && hasVerificationGate(guild),
            locked,
        })
    if (!traits) return base
    if (isNsfwChannel(channel)) return traits.nsfw
    if (isSpoilerChannel(channel)) return traits.spoiler
    if (roleRequired)
        return gameInvites ? 'ExperimentalLfgLockIcon' : traits.locked
    return base
}
