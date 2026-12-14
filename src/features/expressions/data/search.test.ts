/// <reference types="bun" />
import { expect, mock, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import type { ContextGuild, ExpressionContext } from './search'
import type { UnicodeEmoji } from './types'
import type { UnicodeEmojiData } from './unicode'

// unicode.ts reads the dataset with expo-file-system, which is not loaded here.
mock.module('expo-file-system', () => ({ File: class {}, Paths: {} }))
const { emojiSuggestionsFor, searchEmojis } = await import('./search')

const dataset = JSON.parse(
    readFileSync(
        `${import.meta.dir}/../../../../android/app/src/main/assets/unicode-emojis.json`,
        'utf8',
    ),
) as { emojis: Array<[string[], string, number, number]> }
const all: UnicodeEmoji[] = dataset.emojis
    // Skin tone variants hang off their base emoji and are not listed.
    .filter(([, , , flags]) => (flags & 4) === 0)
    .map(([names, surrogates, unicodeVersion]) => ({
        type: 'unicode',
        uniqueName: names[0] as string,
        names,
        surrogates,
        unicodeVersion,
        hasDiversity: false,
        hasMultiDiversity: false,
        isDiversityChild: false,
        diversityChildren: {},
    }))
const unicode = {
    categories: [],
    all,
    shortcuts: {},
    byName: new Map(),
    bySurrogates: new Map(),
} as UnicodeEmojiData

const GUILD = 'g1'
const guild = (names: string[], id = GUILD): ContextGuild => ({
    id,
    name: id,
    stickers: [],
    memberRoleIds: [],
    emojis: names.map(name => ({ id: `${id}-${name}`, name, roles: [] })),
})

/** A context in the guild `g1`, which holds `names`; no Unicode emojis unless asked for. */
const context = (
    names: string[],
    extra: Partial<ExpressionContext> = {},
): ExpressionContext => ({
    premiumType: 0,
    guildId: GUILD,
    channel: null,
    guilds: [guild(names)],
    ...extra,
})

const found = (query: string, ctx: ExpressionContext, count = 0) =>
    searchEmojis(query, ctx, { count }).unlocked.map(emoji =>
        emoji.type === 'custom' ? emoji.name : emoji.uniqueName,
    )

test('a joined, spaced or reordered query finds the name', () => {
    const ctx = context(['cat_cry', 'dog_cry', 'cat_smile'])
    for (const query of ['catcry', 'cat cry', 'cat_cry', 'cry cat'])
        expect(found(query, ctx)).toEqual(['cat_cry'])
})

test('digit runs are units and the exact run goes first', () => {
    const ctx = context(['cat_12', 'cat_20', 'cat02', 'cat_2'])
    // cat_12 only fills in as a typo of cat2, after the real matches.
    expect(found('cat2', ctx)).toEqual(['cat_2', 'cat02', 'cat_20', 'cat_12'])
})

test('tiers decide the order, not the order of the list', () => {
    const ctx = context(['xxcatxx', 'dog_cat', 'category', 'cat'])
    expect(found('cat', ctx)).toEqual(['cat', 'category', 'dog_cat', 'xxcatxx'])
})

test('usage breaks a tie within a tier', () => {
    const scores: Record<string, number> = { 'g1-cat_b': 500 }
    const ctx = context(['cat_a', 'cat_b', 'cat_c'], {
        emojiScore: key => scores[key] ?? null,
    })
    expect(found('cat', ctx)).toEqual(['cat_b', 'cat_a', 'cat_c'])
})

test('usage does not lift a name over a better tier', () => {
    const ctx = context(['cat', 'category'], {
        emojiScore: key => (key === 'g1-category' ? 100000 : null),
    })
    expect(found('cat', ctx)).toEqual(['cat', 'category'])
})

test('typos find names only while few names match', () => {
    const few = context(['heart_eyes', 'dog'])
    expect(found('hert', few)).toEqual(['heart_eyes'])
    expect(found('he', few)).toEqual(['heart_eyes'])
    const many = context([
        'cat_1',
        'cat_2',
        'cat_3',
        'cat_4',
        'cat_5',
        'cat_6',
        'cot',
    ])
    expect(found('cat', many)).not.toContain('cot')
    expect(found('cat', context(['cat', 'cot']))).toEqual(['cat', 'cot'])
    // Two characters are too few to guess at.
    expect(found('ca', context(['cot']))).toEqual([])
})

test('emojis that need Nitro are listed apart, and count caps the usable ones', () => {
    const ctx = context(['cat_1', 'cat_2', 'cat_3'], {
        guilds: [guild(['cat_1', 'cat_2', 'cat_3']), guild(['cat_far'], 'g2')],
    })
    const result = searchEmojis('cat', ctx, { count: 2 })
    expect(result.unlocked.length).toBe(2)
    expect(
        result.locked.map(emoji => (emoji as { name: string }).name),
    ).toEqual(['cat_far'])
})

test('unicode emojis are found by name and alias, by typo, and by sign', () => {
    const ctx = context([], { unicode })
    expect(found('hart', ctx)).toContain('heart')
    expect(found('heatr', ctx)[0]).toBe('heart')
    expect(found('+1', ctx)[0]).toBe('thumbsup')
    expect(found('-1', ctx)[0]).toBe('thumbsdown')
    expect(found('thumbs_up', ctx)[0]).toBe('thumbsup')
    expect(found('x', ctx)[0]).toBe('x')
    expect(found('100', ctx)[0]).toBe('100')
})

test('the colon autocomplete uses the same ranking', () => {
    const ctx = context(['cat_cry', 'dog_cry'])
    const suggestions = emojiSuggestionsFor(':cry_cat', ctx)
    expect(suggestions?.kind).toBe('colon')
    expect(
        suggestions?.unlocked.map(emoji => (emoji as { name: string }).name),
    ).toEqual(['cat_cry'])
})

test('the colon autocomplete stays closed right after a word, as on desktop', () => {
    const ctx = context(['cat_cry', '1234'])
    expect(emojiSuggestionsFor('r:cat', ctx)?.kind).not.toBe('colon')
    expect(emojiSuggestionsFor('1:123', ctx)?.kind).not.toBe('colon')
})

test('the word bar finds a name by a run of its digits, from 2 digits on', () => {
    const ctx = context(['Mika67', 'Mika6', 'cat_67', 'six7'])
    const bar = emojiSuggestionsFor('67', ctx)
    const names = bar?.unlocked.map(
        emoji => emoji.type === 'custom' && emoji.name,
    )
    expect(names).toContain('Mika67')
    expect(names).toContain('cat_67')
    expect(names).not.toContain('Mika6')
    expect(emojiSuggestionsFor('6', ctx)).toBeNull()
})

test('the word bar matches word starts only, not substrings or typos', () => {
    const ctx = context(['heart', 'chart', 'sweetheart'])
    const bar = emojiSuggestionsFor('hea', ctx)
    expect(
        bar?.unlocked.map(emoji => emoji.type === 'custom' && emoji.name),
    ).toEqual(['heart'])
})
