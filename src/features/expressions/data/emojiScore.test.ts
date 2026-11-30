/// <reference types="bun" />
import { expect, test } from 'bun:test'
import {
    fuzzyScoreName,
    prepareName,
    prepareQuery,
    scoreName,
    splitWords,
} from './emojiScore'
import type { EmojiName, EmojiQuery } from './emojiScore'

/** Names that match `query`, best first; ties keep the input order. */
function ranked(
    query: string,
    names: string[],
    score: (q: EmojiQuery, n: EmojiName) => number = scoreName,
): string[] {
    const q = prepareQuery(query)
    if (!q) return []
    return names
        .map((name, index) => ({
            name,
            index,
            score: score(q, prepareName(name)),
        }))
        .filter(item => item.score > 0)
        .sort((a, b) => b.score - a.score || a.index - b.index)
        .map(item => item.name)
}

test('names and queries split on separators, case changes and digit runs', () => {
    expect(splitWords('cat_cry')).toEqual(['cat', 'cry'])
    expect(splitWords('cat-cry cat')).toEqual(['cat', 'cry', 'cat'])
    expect(splitWords('catCry')).toEqual(['cat', 'cry'])
    expect(splitWords('HTMLParser')).toEqual(['html', 'parser'])
    expect(splitWords('cat02')).toEqual(['cat', '02'])
    expect(splitWords('u7a7a')).toEqual(['u', '7', 'a', '7', 'a'])
    expect(splitWords('name~2')).toEqual(['name', '2'])
    expect(splitWords('piñata')).toEqual(['piñata'])
    expect(splitWords('__')).toEqual([])
})

test('a joined, spaced, underscored or dashed query finds the name', () => {
    for (const query of ['catcry', 'cat cry', 'cat_cry', 'cat-cry', 'CatCry'])
        expect(ranked(query, ['cat_cry'])).toEqual(['cat_cry'])
})

test('the words may come in any order, after the ordered ones', () => {
    expect(ranked('cry cat', ['cat_cry'])).toEqual(['cat_cry'])
    expect(ranked('cry cat', ['cry_cat_face', 'cat_cry'])).toEqual([
        'cry_cat_face',
        'cat_cry',
    ])
    expect(ranked('cat cry', ['cry_cat', 'cat_with_cry'])).toEqual([
        'cat_with_cry',
        'cry_cat',
    ])
})

test('tiers run exact, prefix, word prefixes, any order, substring', () => {
    const names = [
        'xxcatxx', // substring
        'dog_cat_face', // a word
        'category', // prefix
        'cat', // exact
    ]
    expect(ranked('cat', names)).toEqual([
        'cat',
        'category',
        'dog_cat_face',
        'xxcatxx',
    ])
    // A joined substring across a word boundary.
    expect(ranked('atcr', ['cat_cry'])).toEqual(['cat_cry'])
    // A whole word beats a longer word that starts with the same letters.
    expect(ranked('cat', ['category', 'cat_face'])).toEqual([
        'cat_face',
        'category',
    ])
})

test('a digit run is one unit and an exact run beats a prefix of one', () => {
    const names = ['cat_12', 'cat_20', 'cat02', 'cat_2', 'cat']
    expect(ranked('cat2', names)).toEqual(['cat_2', 'cat02', 'cat_20'])
    expect(ranked('cat02', names)).toEqual(['cat02', 'cat_2'])
    expect(ranked('cat 2', names)).toEqual(['cat_2', 'cat02', 'cat_20'])
    expect(ranked('1', ['100', '1234', 'one', '1'])).toEqual([
        '1',
        '100',
        '1234',
    ])
    expect(ranked('10', ['100', '1', '2_10'])).toEqual(['100', '2_10'])
})

test('a digit run never matches from the middle of another run', () => {
    expect(ranked('cat2', ['cat_12'])).toEqual([])
    expect(ranked('2', ['12', 'x2', 'two'])).toEqual(['x2'])
    expect(ranked('21', ['1_21', '121'])).toEqual(['1_21'])
})

test('a sign stays part of an exact match', () => {
    expect(ranked('-1', ['+1', '-1'])).toEqual(['-1', '+1'])
    expect(ranked('+1', ['-1', '+1'])).toEqual(['+1', '-1'])
})

test('a query without letters or digits has no tokens', () => {
    expect(prepareQuery('')).toBeNull()
    expect(prepareQuery(' _ ')).toBeNull()
})

test('fuzzy finds typos of 3 or more letters, closest first', () => {
    const fuzzy = (query: string, names: string[]) =>
        ranked(query, names, fuzzyScoreName)
    expect(fuzzy('hart', ['heart', 'hat', 'dog'])).toEqual(['heart', 'hat'])
    expect(fuzzy('heatr', ['heart'])).toEqual(['heart'])
    expect(fuzzy('hert', ['heart_eyes'])).toEqual(['heart_eyes'])
    expect(fuzzy('catcyr', ['cat_cry'])).toEqual(['cat_cry'])
    expect(fuzzy('hrt', ['heart'])).toEqual([])
    expect(fuzzy('ha', ['heart', 'hat'])).toEqual([])
    expect(fuzzy('xyzzy', ['heart'])).toEqual([])
    expect(fuzzy('hart', ['heart', 'hat'])[0]).toBe('heart')
})

test('fuzzy tolerates two edits only in longer queries', () => {
    const fuzzy = (query: string, names: string[]) =>
        ranked(query, names, fuzzyScoreName)
    expect(fuzzy('hat', ['hot', 'hxx'])).toEqual(['hot'])
    expect(fuzzy('chrismas', ['christmas_tree'])).toEqual(['christmas_tree'])
    expect(fuzzy('chrsmas', ['christmas_tree'])).toEqual(['christmas_tree'])
})

test('a better tier always outscores fuzzy', () => {
    const q = prepareQuery('heart') as EmojiQuery
    const exact = scoreName(q, prepareName('heart'))
    const typo = fuzzyScoreName(q, prepareName('hert'))
    const sub = scoreName(q, prepareName('xheartx'))
    expect(typo).toBeGreaterThan(0)
    expect(sub).toBeGreaterThan(typo)
    expect(exact).toBeGreaterThan(sub)
})
