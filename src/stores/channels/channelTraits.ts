import { ChannelFlags } from '../../core/discord/channelFlags'
import { GUILD_TEXTUAL_CHANNEL_TYPES } from '../../core/discord/channelType'
import { isThread } from './channels'
import type { Channel } from './channels'

/** ChannelRecord.isNSFW: the legacy name prefix of an age-restricted channel. */
const NSFW_NAME = /^nsfw(-|$)/

/** ChannelRecord.isNSFW: age-restricted, or named like one from before the setting. */
export const isNsfwChannel = (channel: Channel): boolean =>
    channel.nsfw === true ||
    (!isThread(channel) &&
        GUILD_TEXTUAL_CHANNEL_TYPES.has(channel.type) &&
        NSFW_NAME.test(channel.name ?? ''))

/** ChannelRecord.isSpoilerChannel. */
export const isSpoilerChannel = (channel: Channel): boolean =>
    ((channel.flags ?? 0) & ChannelFlags.IS_SPOILER_CHANNEL) !== 0

/** ChannelRecord.isGameInvitesChannel. */
export const isGameInvitesChannel = (channel: Channel): boolean =>
    ((channel.flags ?? 0) & ChannelFlags.IS_GAME_INVITES_CHANNEL) !== 0
