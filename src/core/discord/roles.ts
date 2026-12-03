/** Role permission bits that `Permission` (permissions.ts) does not name (docs.discord.food, Permissions). */
export const RolePermission = {
    SEND_TTS_MESSAGES: 1n << 12n,
    USE_APPLICATION_COMMANDS: 1n << 31n,
    REQUEST_TO_SPEAK: 1n << 32n,
    USE_EMBEDDED_ACTIVITIES: 1n << 39n,
    USE_SOUNDBOARD: 1n << 42n,
    USE_EXTERNAL_SOUNDS: 1n << 45n,
    SET_VOICE_CHANNEL_STATUS: 1n << 48n,
    SEND_POLLS: 1n << 49n,
    USE_EXTERNAL_APPS: 1n << 50n,
} as const

/** The longest role name the API accepts. */
export const MAX_ROLE_NAME_LENGTH = 100

/** Constants.DEFAULT_ROLE_COLOR: the grey shown for a role without a colour (0x99aab5). */
export const DEFAULT_ROLE_COLOR = 10070709
