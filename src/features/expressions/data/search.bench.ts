/// <reference types="bun" />
/**
 * Times `searchEmojis` against the matcher it replaced (a substring over names without underscores, ranked as the
 * reference does). Run with `bun src/features/expressions/data/search.bench.ts`. Numbers are Bun on a desktop,
 * useful for comparing the two, not as phone timings.
 */
import { mock } from 'bun:test'
import { readFileSync } from 'node:fs'
import { EmojiDisabledReason, getEmojiUnavailableReason } from './availability'
import type { ContextGuild, ExpressionContext, SearchEmoji } from './search'
import type { UnicodeEmoji } from './types'
import type { UnicodeEmojiData } from './unicode'

mock.module('expo-file-system', () => ({ File: class {}, Paths: {} }))
const { listEmojis, searchEmojis } = await import('./search')

const dataset = JSON.parse(
    readFileSync(
        `${import.meta.dir}/../../../../android/app/src/main/assets/unicode-emojis.json`,
        'utf8',
    ),
) as { emojis: Array<[string[], string, number, number]> }
const unicode = {
    categories: [],
    all: dataset.emojis
        .filter(([, , , flags]) => (flags & 4) === 0)
        .map(
            ([names, surrogates, unicodeVersion]): UnicodeEmoji => ({
                type: 'unicode',
                uniqueName: names[0] as string,
                names,
                surrogates,
                unicodeVersion,
                hasDiversity: false,
                hasMultiDiversity: false,
                isDiversityChild: false,
                diversityChildren: {},
            }),
        ),
    shortcuts: {},
    byName: new Map(),
    bySurrogates: new Map(),
} as UnicodeEmojiData

const WORDS = [
    'cat',
    'cry',
    'heart',
    'pepe',
    'sad',
    'happy',
    'wave',
    'blob',
    'fire',
    'cool',
    'dance',
    'party',
    'smug',
    'thonk',
    'love',
    'hype',
]
const SYLLABLES = [
    'ba',
    'ko',
    'mi',
    'ra',
    'su',
    'ten',
    'lo',
    'vi',
    'dra',
    'pon',
    'zu',
    'fel',
]
/** Deterministic pseudo-random names like a server's: common and made-up words, digits, camelCase. */
function customNames(count: number, seed: number): string[] {
    let state = seed
    const next = (max: number) => {
        state = (state * 1103515245 + 12345) & 0x7fffffff
        return (state >>> 8) % max
    }
    const word = () =>
        next(10) < 3
            ? (WORDS[next(WORDS.length)] as string)
            : Array.from(
                  { length: 2 + next(2) },
                  () => SYLLABLES[next(SYLLABLES.length)],
              ).join('')
    return Array.from({ length: count }, () => {
        const first = word()
        const second = word()
        const shape = next(4)
        if (shape === 0) return `${first}_${second}`
        if (shape === 1) return `${first}${next(40)}`
        if (shape === 2)
            return `${first}${second.replace(/^./, c => c.toUpperCase())}`
        return `${first}_${second}_${next(12)}`
    })
}

const GUILDS = 40
const PER_GUILD = 100
const guilds: ContextGuild[] = Array.from({ length: GUILDS }, (_, g) => ({
    id: `g${g}`,
    name: `g${g}`,
    stickers: [],
    memberRoleIds: [],
    emojis: customNames(PER_GUILD, g + 1).map((name, index) => ({
        id: `g${g}-${index}`,
        name,
        roles: [],
    })),
}))
const makeContext = (): ExpressionContext => ({
    premiumType: 2,
    guildId: 'g0',
    channel: null,
    guilds,
    unicode,
    emojiScore: key => (key.endsWith('-7') ? 300 : null),
})

// The matcher before: substring over names without underscores, ranked as the reference does.
const escapeRegex = (text: string) =>
    text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const nameOf = (emoji: SearchEmoji) =>
    emoji.type === 'unicode' ? emoji.uniqueName : emoji.name
const stripped = new WeakMap<SearchEmoji[], string[][]>()
function legacySearch(
    query: string,
    context: ExpressionContext,
    count: number,
) {
    const list = listEmojis(context)
    let names = stripped.get(list)
    if (!names) {
        names = list.map(emoji =>
            (emoji.type === 'unicode' ? emoji.names : [emoji.name]).map(name =>
                name.replaceAll('_', '').toLowerCase(),
            ),
        )
        stripped.set(list, names)
    }
    const needle = query.toLowerCase().replace(/[ _]/g, '')
    const hits: SearchEmoji[] = []
    for (let index = 0; index < list.length; index++) {
        if (!names[index]?.some(name => name.includes(needle))) continue
        const emoji = list[index] as SearchEmoji
        const reason = getEmojiUnavailableReason(emoji, context)
        if (reason === EmojiDisabledReason.PREMIUM_LOCKED || reason !== null)
            continue
        hits.push(emoji)
    }
    const lower = query.toLowerCase()
    const escaped = escapeRegex(lower)
    const prefix = new RegExp(`^${escaped}`, 'i')
    const word = new RegExp(`(^|_|[A-Z])${escaped}s?([A-Z]|_|$)`)
    const scored = hits.map(emoji => {
        const name = nameOf(emoji)
        const lowered = name.toLowerCase()
        const base =
            1 +
            (lowered === lower ? 4 : 0) +
            (word.test(lowered) ? 2 : 0) +
            (prefix.test(name) ? 1 : 0)
        const frecency = context.emojiScore?.(name) ?? null
        return {
            emoji,
            name,
            score:
                frecency === null ? base : base * Math.max(1, frecency / 100),
        }
    })
    scored.sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : 1))
    return scored.slice(0, count).map(item => item.emoji)
}

const QUERIES = [
    'ca',
    'cat',
    'catcry',
    'cat cry',
    'cry cat',
    'cat2',
    'hart',
    'x',
    'thumbs',
]
const COUNT = 10
const RUNS = 200

function time(run: () => unknown): number {
    for (let i = 0; i < 20; i++) run()
    const start = performance.now()
    for (let i = 0; i < RUNS; i++) run()
    return (performance.now() - start) / RUNS
}

const total = listEmojis(makeContext()).length
console.log(
    `${total} emojis (${unicode.all.length} Unicode), ${RUNS} runs each, count ${COUNT}`,
)
console.log(
    'query'.padEnd(10),
    'before ms'.padStart(10),
    'after ms'.padStart(10),
    'results after',
)
const context = makeContext()
for (const query of QUERIES) {
    const before = time(() => legacySearch(query, context, COUNT))
    const after = time(() => searchEmojis(query, context, { count: COUNT }))
    const shown = searchEmojis(query, context, { count: COUNT })
        .unlocked.slice(0, 3)
        .map(nameOf)
        .join(' ')
    console.log(
        query.padEnd(10),
        before.toFixed(3).padStart(10),
        after.toFixed(3).padStart(10),
        shown,
    )
}

// The first search of a new context: lists and split names are built once.
const cold: number[] = []
for (let i = 0; i < 20; i++) {
    const fresh = makeContext()
    const start = performance.now()
    searchEmojis('cat', fresh, { count: COUNT })
    cold.push(performance.now() - start)
}
console.log(
    'first search of a new context, ms (median of 20):',
    (cold.sort((a, b) => a - b)[10] as number).toFixed(2),
)
const coldLegacy: number[] = []
for (let i = 0; i < 20; i++) {
    const fresh = makeContext()
    const start = performance.now()
    legacySearch('cat', fresh, COUNT)
    coldLegacy.push(performance.now() - start)
}
console.log(
    'before, same, ms (median of 20):',
    (coldLegacy.sort((a, b) => a - b)[10] as number).toFixed(2),
)
