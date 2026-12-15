/** ApplicationCommandType (docs.discord.food, Application Commands). */
export const CommandType = {
    CHAT: 1,
    USER: 2,
    MESSAGE: 3,
    PRIMARY_ENTRY_POINT: 4,
} as const

/** ApplicationCommandOptionType. */
export const CommandOptionType = {
    SUB_COMMAND: 1,
    SUB_COMMAND_GROUP: 2,
    STRING: 3,
    INTEGER: 4,
    BOOLEAN: 5,
    USER: 6,
    CHANNEL: 7,
    ROLE: 8,
    MENTIONABLE: 9,
    NUMBER: 10,
    ATTACHMENT: 11,
} as const

export type CommandOptionTypeValue =
    (typeof CommandOptionType)[keyof typeof CommandOptionType]

/** InteractionContextType: where a command may run. */
export const InteractionContextType = {
    GUILD: 0,
    BOT_DM: 1,
    PRIVATE_CHANNEL: 2,
} as const

/** ApplicationIntegrationType: how an application is installed. */
export const IntegrationType = {
    GUILD_INSTALL: 0,
    USER_INSTALL: 1,
} as const

/** ApplicationCommandUtils.DISABLED_BY_DEFAULT_PERMISSION_FLAG: `default_member_permissions` of a command only admins see. */
export const DISABLED_BY_DEFAULT_PERMISSIONS = '0'

/** ApplicationCommandUtils.allChannelsSentinel: the channel id that stands for every channel of a guild. */
export const allChannelsSentinel = (guildId: string): string =>
    (BigInt(guildId) - 1n).toString()

/** The largest integer an INTEGER option takes without its own `max_value`. */
export const MAX_SAFE_OPTION_INTEGER = 2 ** 53
