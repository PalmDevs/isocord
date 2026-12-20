/** Discord channel types. */
export const ChannelType = {
    GUILD_TEXT: 0,
    DM: 1,
    GUILD_VOICE: 2,
    GROUP_DM: 3,
    GUILD_CATEGORY: 4,
    GUILD_ANNOUNCEMENT: 5,
    ANNOUNCEMENT_THREAD: 10,
    PUBLIC_THREAD: 11,
    PRIVATE_THREAD: 12,
    GUILD_STAGE_VOICE: 13,
    GUILD_DIRECTORY: 14,
    GUILD_FORUM: 15,
    GUILD_MEDIA: 16,
} as const

const types = (...values: number[]): ReadonlySet<number> => new Set(values)

/** TEXT_CHANNEL_TYPES (GUILD_APP aside, which isocord does not have). */
export const TEXT_CHANNEL_TYPES = types(
    ChannelType.DM,
    ChannelType.GROUP_DM,
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.ANNOUNCEMENT_THREAD,
    ChannelType.PUBLIC_THREAD,
    ChannelType.PRIVATE_THREAD,
)

/** SLOWMODE_CHANNEL_TYPES: the channels that take a slowmode. */
export const SLOWMODE_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
    ChannelType.ANNOUNCEMENT_THREAD,
    ChannelType.PUBLIC_THREAD,
    ChannelType.PRIVATE_THREAD,
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_STAGE_VOICE,
)

/** NSFW_CHANNEL_TYPES: the channels that can be age-restricted. */
export const NSFW_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_STAGE_VOICE,
)

/** ChannelTypes.LIMITED_CHANNEL_NAME: names are lowercase, without spaces or punctuation. */
export const LIMITED_CHANNEL_NAME_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.ANNOUNCEMENT_THREAD,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
)

/** ChannelTypes.CALLABLE: the channels a call can be made in. */
export const CALLABLE_CHANNEL_TYPES = types(
    ChannelType.DM,
    ChannelType.GROUP_DM,
)

/** ChannelTypes.GUILD_VOCAL (ChannelRecord.isGuildVocal): voice and stage channels. */
export const VOCAL_CHANNEL_TYPES = types(
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_STAGE_VOICE,
)

/** ChannelTypes.GUILD_THREADS_ONLY: channels that hold posts instead of messages. */
export const THREADS_ONLY_CHANNEL_TYPES = types(
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
)

/** ChannelTypes.APPLICATION_MANAGEABLE (without guild apps): a group DM can be run by an application. */
export const APPLICATION_MANAGEABLE_TYPES = types(ChannelType.GROUP_DM)

/** isReadableType: the channels that have a read state. */
export const READABLE_CHANNEL_TYPES = types(
    ChannelType.DM,
    ChannelType.GROUP_DM,
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.ANNOUNCEMENT_THREAD,
    ChannelType.PUBLIC_THREAD,
    ChannelType.PRIVATE_THREAD,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_STAGE_VOICE,
)

/** TOGGLE_ANNOUNCEMENT_CHANNEL_TYPES: the channels that can switch between text and announcement. */
export const TOGGLE_ANNOUNCEMENT_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
)

/** GUILD_WEBHOOK_CHANNEL_TYPES (GUILD_APP aside): the channels that can hold webhooks. */
export const WEBHOOK_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_STAGE_VOICE,
)

/** ChannelTypes.GUILD_TEXTUAL (the types isocord has): guild channels with a chat, voice and stage included. */
export const GUILD_TEXTUAL_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.ANNOUNCEMENT_THREAD,
    ChannelType.PUBLIC_THREAD,
    ChannelType.PRIVATE_THREAD,
    ChannelType.GUILD_STAGE_VOICE,
)

/** ChannelTypes.TEXTUAL (the types isocord has): the channels with a chat, voice and stage channels included. */
export const TEXTUAL_CHANNEL_TYPES = types(
    ...TEXT_CHANNEL_TYPES,
    ChannelType.GUILD_VOICE,
    ChannelType.GUILD_STAGE_VOICE,
)

/** GUILD_FOLLOW_DESTINATION_CHANNEL_TYPES: the channels an announcement channel can be followed into. */
export const FOLLOW_DESTINATION_CHANNEL_TYPES = types(ChannelType.GUILD_TEXT)

/** renderDefaultAutoArchiveDuration's channels: the ones that set how long their threads stay shown. */
export const DEFAULT_AUTO_ARCHIVE_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
)

/** isGuildSelectableChannelType, of the channels a server lists (threads are listed apart): GuildChannelStore's SELECTABLE. */
export const GUILD_SELECTABLE_CHANNEL_TYPES = types(
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
    ChannelType.GUILD_DIRECTORY,
    ChannelType.GUILD_FORUM,
    ChannelType.GUILD_MEDIA,
)
