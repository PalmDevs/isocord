import { GuildFeature } from './guild'

/** Limits of a server's custom emojis and stickers (GuildBoostingUtils, docs.discord.food Emoji and Sticker). */

/** Slots per server boost level, for static and for animated emojis each (getMaxEmojiSlots). */
const EMOJI_SLOTS_BY_TIER = [50, 100, 150, 250]
/** Slots per server boost level (getMaxStickerSlots). */
const STICKER_SLOTS_BY_TIER = [5, 15, 30, 60]
/** What the MORE_EMOJI and MORE_STICKERS guild features raise the slots to, at least. */
const MORE_EMOJI_SLOTS = 200
const MORE_STICKER_SLOTS = 60

/** Returns the emoji slots of each kind, static and animated. */
export function emojiSlots(tier: number, features: string[] = []): number {
    const slots = EMOJI_SLOTS_BY_TIER[tier] ?? 0
    return features.includes(GuildFeature.MORE_EMOJI)
        ? Math.max(slots, MORE_EMOJI_SLOTS)
        : slots
}

/** Returns the boost level whose sticker slots the server has: MORE_STICKERS counts as the top one. */
export function stickerTier(tier: number, features: string[] = []): number {
    return features.includes(GuildFeature.MORE_STICKERS)
        ? STICKER_SLOTS_BY_TIER.length - 1
        : tier
}

/** getIncrementalStickerCountForTier: the sticker slots boost level `tier` adds. */
export const stickerTierSlots = (tier: number) =>
    (STICKER_SLOTS_BY_TIER[tier] ?? 0) - (STICKER_SLOTS_BY_TIER[tier - 1] ?? 0)

/** The boost levels, from none to 3. */
export const BOOST_TIERS = [0, 1, 2, 3] as const

/** Returns the sticker slots. */
export function stickerSlots(tier: number, features: string[] = []): number {
    const slots = STICKER_SLOTS_BY_TIER[tier] ?? 0
    return features.includes(GuildFeature.MORE_STICKERS)
        ? Math.max(slots, MORE_STICKER_SLOTS)
        : slots
}

/** EmojiConstants.EMOJI_MAX_FILESIZE_KB: the emoji size the reference recommends, it compresses bigger ones. */
export const EMOJI_MAX_FILE_SIZE_KB = 256
export const MIN_EMOJI_NAME_LENGTH = 2
export const MAX_EMOJI_NAME_LENGTH = 32
export const MIN_STICKER_NAME_LENGTH = 2
export const MAX_STICKER_NAME_LENGTH = 30
export const MAX_STICKER_DESCRIPTION_LENGTH = 100
/** The sticker upload limit, in bytes (MAX_STICKER_FILE_SIZE, 512 KB). */
export const MAX_STICKER_FILE_SIZE = 512 * 1024
/** The file types a sticker can be: PNG, APNG, GIF and Lottie JSON. */
export const STICKER_MIME_TYPES = ['image/png', 'image/gif', 'application/json']
export const DEFAULT_STICKER_MIME_TYPE = 'image/png'

/** Returns a valid emoji name from `raw`: word characters only, 2 to 32 long. */
export function sanitizeEmojiName(raw: string): string {
    const name = raw
        .replace(/\.[^.]*$/, '')
        .replace(/\W+/g, '_')
        .slice(0, MAX_EMOJI_NAME_LENGTH)
    return name.length >= MIN_EMOJI_NAME_LENGTH ? name : 'emoji'
}
