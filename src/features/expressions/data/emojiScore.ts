/**
 * Scores an emoji name against a typed query, for the `:` suggestions and the picker search.
 *
 * Departs from the reference on purpose. `EmojiStore.getSearchResultsOrder` matches a substring and scores it with
 * exact, whole-word and prefix bonuses multiplied by frecency. Here a name and a query are split into words
 * (`_`, `-`, spaces, camelCase, letters against digits), so `catcry`, `cat cry` and `cry cat` all find `cat_cry`.
 * A digit run is one unit, and the best tier wins before frecency is looked at.
 *
 * Tiers, best first: exact, full prefix, word prefixes in order, word prefixes in any order, joined substring,
 * then fuzzy (`fuzzyScoreName`, a bounded typo match). A score is `tier * 4 + quality`, 0 for no match.
 * Pure, and built to run per keystroke over thousands of names: names are split once, and no match allocates.
 */

/** A name split into words, built once per name. */
export interface EmojiName {
    /** Lowercased, as written. */
    raw: string
    /** The words joined without separators. */
    joined: string
    /** Lowercased words. */
    words: string[]
    /** Which letters and digits it holds, one bit each (letters 0 to 25, digits 26 to 31 by residue). */
    mask: number
}

/** A typed query, split the same way. */
export interface EmojiQuery extends EmojiName {
    /** The longest letter word: every tier needs it inside the name, so a name without it is skipped early. */
    gate: string
}

const TIER_EXACT = 6
const TIER_PREFIX = 5
const TIER_WORDS_IN_ORDER = 4
const TIER_WORDS_ANY_ORDER = 3
const TIER_SUBSTRING = 2
const TIER_FUZZY = 1
/** Quality values per tier sit below this. */
const TIER_STEP = 4
/** The lowest score of a name whose words start with the query's, in any order. */
export const WORDS_SCORE = TIER_WORDS_ANY_ORDER * TIER_STEP
/** A bonus when every query word is a whole word of the name (a prefix of one is not). */
const WHOLE_WORDS = 1
/** Exact tier: the words joined are equal, and the text typed is equal. */
const JOINED_EQUAL = 1
const RAW_EQUAL = 2

/** Fuzzy needs this many characters to be worth it. */
const FUZZY_MIN_LENGTH = 3
/** Queries up to this long allow one edit, longer ones two. */
const FUZZY_ONE_EDIT_MAX_LENGTH = 5
/** Queries longer than this skip fuzzy; it also bounds the distance rows. */
const FUZZY_MAX_LENGTH = 32
/** Words past this index are not tracked by the any-order match. */
const MAX_TRACKED_WORDS = 31

const Kind = { SEPARATOR: 0, LOWER: 1, UPPER: 2, DIGIT: 3 } as const
type Kind = (typeof Kind)[keyof typeof Kind]

function kindOf(char: string, code: number): Kind {
    if (code >= 48 && code <= 57) return Kind.DIGIT
    if (code >= 97 && code <= 122) return Kind.LOWER
    if (code >= 65 && code <= 90) return Kind.UPPER
    if (code < 128) return Kind.SEPARATOR
    return char !== char.toLowerCase() ? Kind.UPPER : Kind.LOWER
}

/**
 * Splits text into lowercase words at separators, a lowercase letter before a capital (`catCry`), the end of a
 * capital run (`HTMLParser`) and between letters and digits (`cat02`).
 */
export function splitWords(text: string): string[] {
    const words: string[] = []
    let start = -1
    let previous: Kind = Kind.SEPARATOR
    for (let index = 0; index < text.length; index++) {
        const char = text.charAt(index)
        const kind = kindOf(char, text.charCodeAt(index))
        if (kind === Kind.SEPARATOR) {
            if (start >= 0) words.push(text.slice(start, index).toLowerCase())
            start = -1
        } else if (start < 0) {
            start = index
        } else if (
            (kind === Kind.UPPER &&
                (previous !== Kind.UPPER ||
                    (index + 1 < text.length &&
                        kindOf(
                            text.charAt(index + 1),
                            text.charCodeAt(index + 1),
                        ) === Kind.LOWER))) ||
            (kind === Kind.DIGIT) !== (previous === Kind.DIGIT)
        ) {
            words.push(text.slice(start, index).toLowerCase())
            start = index
        }
        previous = kind
    }
    if (start >= 0) words.push(text.slice(start).toLowerCase())
    return words
}

/** Splits a name once; keep the result. */
export function prepareName(name: string): EmojiName {
    const words = splitWords(name)
    const joined = words.join('')
    return { raw: name.toLowerCase(), joined, words, mask: maskOf(joined) }
}

/** The bit of each character of `text`; a letter or digit sharing a bit with another only makes it less strict. */
function maskOf(text: string): number {
    let mask = 0
    for (let index = 0; index < text.length; index++) {
        const code = text.charCodeAt(index)
        mask |=
            1 <<
            (code >= 97 && code <= 122
                ? code - 97
                : code >= 48 && code <= 57
                  ? 26 + ((code - 48) % 6)
                  : code % 32)
    }
    return mask
}

const bitCount = (value: number) => {
    let rest = value - ((value >>> 1) & 0x55555555)
    rest = (rest & 0x33333333) + ((rest >>> 2) & 0x33333333)
    return (((rest + (rest >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}

/** Splits a typed query, or null when nothing in it is a letter or digit. */
export function prepareQuery(text: string): EmojiQuery | null {
    const name = prepareName(text.trim())
    if (name.words.length === 0) return null
    let gate = ''
    for (const word of name.words)
        if (!isDigits(word) && word.length > gate.length) gate = word
    return { ...name, gate }
}

const isDigits = (word: string) => {
    const code = word.charCodeAt(0)
    return code >= 48 && code <= 57
}

/** Whether two digit runs are the same number, leading zeros apart (`02` and `2`). */
function sameNumber(a: string, b: string): boolean {
    let i = 0
    let j = 0
    while (i < a.length - 1 && a.charCodeAt(i) === 48) i++
    while (j < b.length - 1 && b.charCodeAt(j) === 48) j++
    if (a.length - i !== b.length - j) return false
    for (; i < a.length; i++, j++)
        if (a.charCodeAt(i) !== b.charCodeAt(j)) return false
    return true
}

const NO_MATCH = 0
const PREFIX_WORD = 1
const WHOLE_WORD = 2

/** How a query word matches a name word. A digit run only matches a digit run, from its start. */
function matchWord(queryWord: string, nameWord: string): number {
    if (isDigits(queryWord) !== isDigits(nameWord)) return NO_MATCH
    if (
        isDigits(queryWord)
            ? sameNumber(queryWord, nameWord)
            : queryWord === nameWord
    )
        return WHOLE_WORD
    return nameWord.startsWith(queryWord) ? PREFIX_WORD : NO_MATCH
}

/** The query words as prefixes of name words, in order, leftmost first: 0 none, 1 some prefix, 2 all whole. */
function matchInOrder(query: string[], name: string[]): number {
    let next = 0
    let whole = true
    for (const queryWord of query) {
        let found = NO_MATCH
        while (next < name.length && found === NO_MATCH)
            found = matchWord(queryWord, name[next++] as string)
        if (found === NO_MATCH) return NO_MATCH
        if (found !== WHOLE_WORD) whole = false
    }
    return whole ? WHOLE_WORD : PREFIX_WORD
}

/** The query words as prefixes of distinct name words, in any order: 0 none, 1 some prefix, 2 all whole. */
function matchInAnyOrder(query: string[], name: string[]): number {
    let used = 0
    let whole = true
    for (const queryWord of query) {
        let best = NO_MATCH
        let bestIndex = -1
        const limit = Math.min(name.length, MAX_TRACKED_WORDS)
        for (let index = 0; index < limit && best !== WHOLE_WORD; index++) {
            if (used & (1 << index)) continue
            const found = matchWord(queryWord, name[index] as string)
            if (found > best) {
                best = found
                bestIndex = index
            }
        }
        if (best === NO_MATCH) return NO_MATCH
        used |= 1 << bestIndex
        if (best !== WHOLE_WORD) whole = false
    }
    return whole ? WHOLE_WORD : PREFIX_WORD
}

/** Whether `joined` holds the query's text, not starting inside a digit run when the query starts with a digit. */
function containsJoined(joined: string, query: string): boolean {
    const digitStart = isDigits(query)
    for (
        let at = joined.indexOf(query);
        at >= 0;
        at = joined.indexOf(query, at + 1)
    ) {
        if (!digitStart || at === 0 || !isDigits(joined.charAt(at - 1)))
            return true
    }
    return false
}

/** The score of a name for a query by the exact to substring tiers: 0 for no match. */
export function scoreName(query: EmojiQuery, name: EmojiName): number {
    if (query.gate && !name.joined.includes(query.gate)) return NO_MATCH
    if (name.joined === query.joined)
        return (
            TIER_EXACT * TIER_STEP +
            JOINED_EQUAL +
            (name.raw === query.raw ? RAW_EQUAL : 0)
        )
    const inOrder = matchInOrder(query.words, name.words)
    const whole = inOrder === WHOLE_WORD ? WHOLE_WORDS : 0
    // The same words, only digit runs written differently (`cat02`, `cat_2`).
    if (whole && query.words.length === name.words.length)
        return TIER_EXACT * TIER_STEP
    if (name.joined.startsWith(query.joined))
        return TIER_PREFIX * TIER_STEP + whole
    if (inOrder) return TIER_WORDS_IN_ORDER * TIER_STEP + whole
    const anyOrder = matchInAnyOrder(query.words, name.words)
    if (anyOrder)
        return (
            TIER_WORDS_ANY_ORDER * TIER_STEP +
            (anyOrder === WHOLE_WORD ? WHOLE_WORDS : 0)
        )
    return containsJoined(name.joined, query.joined)
        ? TIER_SUBSTRING * TIER_STEP
        : NO_MATCH
}

// Fuzzy -------------------------------------------------------------------

// Three rows of an optimal string alignment table, reused so a comparison allocates nothing.
const ROW = FUZZY_MAX_LENGTH + FUZZY_ONE_EDIT_MAX_LENGTH + 4
const rows = new Int16Array(ROW * 3)

/**
 * Edit distance (insert, delete, replace, swap of neighbours) of `a` and the first `bLength` characters of `b`,
 * or `max + 1` once it is certain to exceed `max`.
 */
function distance(a: string, b: string, bLength: number, max: number): number {
    if (Math.abs(a.length - bLength) > max) return max + 1
    let before = 0
    let previous = ROW
    let current = ROW * 2
    for (let j = 0; j <= bLength; j++) rows[previous + j] = j
    for (let i = 1; i <= a.length; i++) {
        const charA = a.charCodeAt(i - 1)
        rows[current] = i
        let least = i
        for (let j = 1; j <= bLength; j++) {
            const charB = b.charCodeAt(j - 1)
            let cost = Math.min(
                (rows[previous + j] as number) + 1,
                (rows[current + j - 1] as number) + 1,
                (rows[previous + j - 1] as number) + (charA === charB ? 0 : 1),
            )
            if (
                i > 1 &&
                j > 1 &&
                charA === b.charCodeAt(j - 2) &&
                a.charCodeAt(i - 2) === charB
            )
                cost = Math.min(cost, (rows[before + j - 2] as number) + 1)
            rows[current + j] = cost
            if (cost < least) least = cost
        }
        if (least > max) return max + 1
        const spare = before
        before = previous
        previous = current
        current = spare
    }
    return rows[previous + bLength] as number
}

/** Whether `unit` starts like `query`, or with its first two letters swapped: a cheap reject before the distance. */
const startsLike = (query: string, unit: string) =>
    unit.charCodeAt(0) === query.charCodeAt(0) ||
    (unit.charCodeAt(0) === query.charCodeAt(1) &&
        unit.charCodeAt(1) === query.charCodeAt(0))

/**
 * The score of a name by typo similarity: 0 unless the query has 3 or more characters and is within 1 edit (2 from
 * 6 characters) of a word of the name, of the start of the joined name, or of the whole of it. Closer is better.
 * Cheap rejects (length, first letter) run before the distance.
 */
export function fuzzyScoreName(query: EmojiQuery, name: EmojiName): number {
    const text = query.joined
    if (text.length < FUZZY_MIN_LENGTH || text.length > FUZZY_MAX_LENGTH)
        return NO_MATCH
    const max = text.length <= FUZZY_ONE_EDIT_MAX_LENGTH ? 1 : 2
    // Each edit removes at most one kind of character, so more missing kinds than edits cannot match.
    if (bitCount(query.mask & ~name.mask) > max) return NO_MATCH
    const { joined, words } = name
    // The start of the name, for a query typed halfway; then the whole name, then each word.
    let best = unitDistance(
        text,
        joined,
        Math.min(joined.length, text.length),
        max,
    )
    best = Math.min(best, unitDistance(text, joined, joined.length, max))
    for (const word of words)
        best = Math.min(best, unitDistance(text, word, word.length, max))
    return best > max ? NO_MATCH : TIER_FUZZY * TIER_STEP + (max + 1 - best)
}

/** The distance of `text` to the first `length` characters of `unit`, `max + 1` when a cheap check rules it out. */
function unitDistance(
    text: string,
    unit: string,
    length: number,
    max: number,
): number {
    if (
        length < text.length - max ||
        length > text.length + max ||
        !startsLike(text, unit)
    )
        return max + 1
    return distance(text, unit, length, max)
}

// Searching a list ----------------------------------------------------------

/** Every name of a list of items, flat, with what a search needs to skip most of them cheaply. */
export interface NameIndex {
    itemCount: number
    names: EmojiName[]
    /** The item each name belongs to. */
    owners: Int32Array
    /** The `joined` forms with `\n` between: one native scan finds the names that hold a word. */
    corpus: string
    /** Where each name starts in `corpus`. */
    starts: Int32Array
    /** `mask` and `joined.length` of each name, packed apart from the objects for the fuzzy pass. */
    masks: Int32Array
    lengths: Int32Array
}

/** Splits the names of each item (an emoji's name and aliases) once; keep the result per list. */
export function buildNameIndex(items: string[][]): NameIndex {
    const names: EmojiName[] = []
    const owned: number[] = []
    items.forEach((own, item) => {
        for (const name of own) {
            names.push(prepareName(name))
            owned.push(item)
        }
    })
    const starts = new Int32Array(names.length)
    let corpus = ''
    names.forEach((name, index) => {
        starts[index] = corpus.length
        corpus += `${name.joined}\n`
    })
    return {
        itemCount: items.length,
        names,
        owners: Int32Array.from(owned),
        corpus,
        starts,
        masks: Int32Array.from(names, name => name.mask),
        lengths: Int32Array.from(names, name => name.joined.length),
    }
}

/** The last name that starts at or before `position`, looking from `from`. */
function nameAt(starts: Int32Array, position: number, from: number): number {
    let low = from
    let high = starts.length - 1
    while (low < high) {
        const middle = (low + high + 1) >> 1
        if ((starts[middle] as number) <= position) low = middle
        else high = middle - 1
    }
    return low
}

/** The best `scoreName` of each item (0 for none). Names without the query's longest word are never scored. */
export function scoreItems(index: NameIndex, query: EmojiQuery): Uint8Array {
    const scores = new Uint8Array(index.itemCount)
    const { names, owners, corpus, starts } = index
    const note = (name: number) => {
        const owner = owners[name] as number
        const score = scoreName(query, names[name] as EmojiName)
        if (score > (scores[owner] as number)) scores[owner] = score
    }
    if (!query.gate) {
        for (let name = 0; name < names.length; name++) note(name)
        return scores
    }
    let name = 0
    for (
        let at = corpus.indexOf(query.gate);
        at >= 0;
        at = corpus.indexOf(query.gate, starts[name + 1] ?? corpus.length)
    ) {
        name = nameAt(starts, at, name)
        note(name)
    }
    return scores
}

/** The best `fuzzyScoreName` of each item that `matched` leaves at 0. */
export function fuzzyItems(
    index: NameIndex,
    query: EmojiQuery,
    matched: Uint8Array,
): Uint8Array {
    const scores = new Uint8Array(index.itemCount)
    const length = query.joined.length
    if (length < FUZZY_MIN_LENGTH || length > FUZZY_MAX_LENGTH) return scores
    const max = length <= FUZZY_ONE_EDIT_MAX_LENGTH ? 1 : 2
    const { names, owners, masks, lengths } = index
    for (let name = 0; name < names.length; name++) {
        const owner = owners[name] as number
        if (
            matched[owner] ||
            (lengths[name] as number) < length - max ||
            bitCount(query.mask & ~(masks[name] as number)) > max
        )
            continue
        const score = fuzzyScoreName(query, names[name] as EmojiName)
        if (score > (scores[owner] as number)) scores[owner] = score
    }
    return scores
}
