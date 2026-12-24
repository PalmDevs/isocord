/** discord_protos.users.v1.TypingSuggestion: the verb a custom typing indicator shows. */
export const TypingSuggestion = {
    UNSPECIFIED: 0,
    YAPPING: 1,
    VENTING: 2,
    OVERSHARING: 3,
    BARKING: 4,
    BABBLING: 5,
    DAYDREAMING: 6,
    MEOWING: 7,
    PURRING: 8,
    CHIRPING: 9,
    KEYSMASHING: 10,
    THINKING: 11,
    SQUEAKING: 12,
} as const
export type TypingSuggestion =
    (typeof TypingSuggestion)[keyof typeof TypingSuggestion]

/** discord_protos.users.v1.TypingIndicatorAnimation: how the three emojis move. */
export const TypingIndicatorAnimation = {
    UNSPECIFIED: 0,
    PULSE: 1,
    RING: 2,
    WAVE: 3,
} as const
export type TypingIndicatorAnimation =
    (typeof TypingIndicatorAnimation)[keyof typeof TypingIndicatorAnimation]

/** CUSTOM_TYPING_INDICATOR_EMOJI_COUNT: a style shows its emojis only with exactly this many. */
export const TYPING_INDICATOR_EMOJI_COUNT = 3

/** A user's `typing_indicator_style`, as TYPING_START carries it. */
export interface RawTypingIndicatorStyle {
    emojis?: {
        custom_emoji_id?: string | null
        unicode_emoji?: string | null
        animated?: boolean | null
    }[]
    typing_suggestion?: number | null
    animation?: number | null
}

/** A custom emoji has an id, a Unicode one only its surrogates in `name`. */
export interface TypingIndicatorEmoji {
    id: string | null
    name: string
    animated: boolean
}

/** CustomTypingIndicatorConfig. */
export interface TypingIndicatorStyle {
    emojis: readonly TypingIndicatorEmoji[]
    typingSuggestion: number
    animation: number
}

/** Parses a raw style (parseServerTypingIndicatorStyle). Returns null without one. */
export function parseTypingIndicatorStyle(
    raw: RawTypingIndicatorStyle | null | undefined,
): TypingIndicatorStyle | null {
    if (raw == null) return null
    return {
        emojis: (raw.emojis ?? []).map(emoji =>
            emoji.custom_emoji_id != null
                ? {
                      id: emoji.custom_emoji_id,
                      name: '',
                      animated: emoji.animated ?? false,
                  }
                : {
                      id: null,
                      name: emoji.unicode_emoji ?? '',
                      animated: false,
                  },
        ),
        typingSuggestion: raw.typing_suggestion ?? TypingSuggestion.UNSPECIFIED,
        animation: raw.animation ?? TypingIndicatorAnimation.UNSPECIFIED,
    }
}

/** Returns whether the style shows its emojis (hasCustomTypingIndicatorEmojis). */
export const hasTypingIndicatorEmojis = (style: TypingIndicatorStyle) =>
    style.emojis.length === TYPING_INDICATOR_EMOJI_COUNT

/** Returns the animation that plays: none without the emojis (getEffectiveCustomTypingIndicatorAnimation). */
export const effectiveTypingIndicatorAnimation = (
    style: TypingIndicatorStyle,
): number =>
    hasTypingIndicatorEmojis(style)
        ? style.animation
        : TypingIndicatorAnimation.UNSPECIFIED
