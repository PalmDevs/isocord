/** Ranges of code spans and blocks: nothing inside them is a mention or markdown. */
export function codeRanges(text: string): Array<[number, number]> {
    const ranges: Array<[number, number]> = []
    const pattern = /```[\s\S]*?(?:```|$)|``[^\n]+?``|`[^`\n]+`/g
    for (let match = pattern.exec(text); match; match = pattern.exec(text))
        ranges.push([match.index, match.index + match[0].length])
    return ranges
}

/**
 * Ranges of masked links and URLs, which MessageParser's `link`, `autolink` and `url` rules send as they are.
 */
function linkRanges(text: string): Array<[number, number]> {
    const pattern = /\[[^\]\n]*\]\(<?https?:\/\/[^\s)]+\)|https?:\/\/[^\s<]+/g
    return Array.from(text.matchAll(pattern), match => [
        match.index,
        match.index + match[0].length,
    ])
}

export const inRanges = (ranges: Array<[number, number]>, position: number) =>
    ranges.some(([start, end]) => position >= start && position < end)

/**
 * A `:name:` as the reference's `EMOJI_NAME_RE` reads it: non-space, non-colon characters, optionally with a
 * `::skin-tone-N` suffix. Not limited to word characters (`+1`, `piñata`), to 2 letters (`x`) or to 32.
 */
const NAME = '[^\\s:]+(?:::skin-tone-\\d)?'

/**
 * Not right after a digit or `<` (with one character): not a time like `12:30:` or the `:name:` of a written-out
 * `<a:name:id>`. Right after a letter, as on desktop (`r:sob:`).
 */
const BOUNDARY = '(?<!\\d|<\\w?)'

/**
 * The `:name:` that ends at `cursor`, just closed by typing its second colon, when `lookup` knows the name (our own
 * addition, not found in the reference's native ChatInput). Not inside code or a link.
 */
export function typedShortcode(
    text: string,
    cursor: number,
    lookup: (name: string) => string | undefined,
): { location: number; length: number; text: string } | undefined {
    const match = new RegExp(`${BOUNDARY}(?<!:):(${NAME}):$`).exec(
        text.slice(0, cursor),
    )
    if (!match) return undefined
    const literal = [...codeRanges(text), ...linkRanges(text)]
    if (inRanges(literal, match.index)) return undefined
    const emoji = lookup(match[1] ?? '')
    return emoji
        ? { location: match.index, length: match[0].length, text: emoji }
        : undefined
}

/**
 * The `:name:` of Unicode emojis in a message about to be sent, outside code and links. The reference converts them when it
 * parses the message (`MarkupRules` emoji rule, `convertNameToSurrogate`).
 */
export function unicodeShortcodes(
    text: string,
    lookup: (name: string) => string | undefined,
): Array<{ start: number; end: number; text: string }> {
    const found: Array<{ start: number; end: number; text: string }> = []
    if (!text.includes(':')) return found
    const literal = [...codeRanges(text), ...linkRanges(text)]
    const pattern = new RegExp(`${BOUNDARY}:(${NAME}):`, 'g')
    for (let m = pattern.exec(text); m; m = pattern.exec(text)) {
        const emoji = lookup(m[1] ?? '')
        if (!emoji || inRanges(literal, m.index)) continue
        found.push({ start: m.index, end: m.index + m[0].length, text: emoji })
    }
    return found
}
