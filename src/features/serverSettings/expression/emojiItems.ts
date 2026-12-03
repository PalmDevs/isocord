import type { EmojiWithUser } from '../../../stores/expressionAdmin'

/** A row of the emoji list: a section title, or an emoji with its place in its section. */
export type EmojiItem =
    | { type: 'section'; key: string; title: string; left: number }
    | {
          type: 'emoji'
          key: string
          emoji: EmojiWithUser
          start: boolean
          end: boolean
      }

/** Returns the rows of one section: its title and its emojis as one group. */
function section(
    title: string,
    emojis: EmojiWithUser[],
    slots: number,
): EmojiItem[] {
    if (!emojis.length) return []
    return [
        {
            type: 'section',
            key: title,
            title,
            left: Math.max(slots - emojis.length, 0),
        },
        ...emojis.map((emoji, index) => ({
            type: 'emoji' as const,
            key: emoji.id,
            emoji,
            start: index === 0,
            end: index === emojis.length - 1,
        })),
    ]
}

/** computeEmojiItems: newest first, the static emojis then the animated ones, each under its slots left. */
export function emojiItems(
    emojis: EmojiWithUser[],
    slots: number,
    titles: { static: string; animated: string },
): EmojiItem[] {
    const newest = [...emojis].reverse()
    return [
        ...section(
            titles.static,
            newest.filter(emoji => !emoji.animated),
            slots,
        ),
        ...section(
            titles.animated,
            newest.filter(emoji => emoji.animated),
            slots,
        ),
    ]
}
