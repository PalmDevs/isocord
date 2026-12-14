/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { typedShortcode, unicodeShortcodes } from './shortcode'

// The names come from the shipped dataset, so every alias is covered as the app sees it.
const dataset = JSON.parse(
    readFileSync(
        `${import.meta.dir}/../../../../../android/app/src/main/assets/unicode-emojis.json`,
        'utf8',
    ),
) as { emojis: Array<[string[], string]> }
const byName = new Map<string, string>()
for (const [names, surrogates] of dataset.emojis)
    for (const name of names) byName.set(name, surrogates)
const lookup = (name: string) => byName.get(name)

/** What typing the closing colon at the end of `text` does. */
const typed = (text: string) => {
    const found = typedShortcode(text, text.length, lookup)
    return found && text.slice(0, found.location) + found.text
}

test('a one character name converts when its closing colon is typed', () => {
    expect(typed(':x:')).toBe('❌')
    expect(typed(':o:')).toBe('⭕')
    expect(typed(':v:')).toBe('✌️')
    expect(typed(':b:')).toBe('🅱️')
    expect(typed(':m:')).toBe('Ⓜ️')
    expect(typed('ok :x:')).toBe('ok ❌')
})

test('a name right after a letter converts, as on desktop', () => {
    expect(typed('r:x:')).toBe('r❌')
    expect(
        unicodeShortcodes('r:x::o:', lookup).map(found => found.text),
    ).toEqual(['❌', '⭕'])
})

test('names with a sign or digits convert', () => {
    expect(typed(':+1:')).toBe('👍')
    expect(typed(':-1:')).toBe('👎')
    expect(typed(':100:')).toBe('💯')
    expect(typed(':piñata:')).toBe('🪅')
})

test('every name and alias of the dataset converts', () => {
    for (const [name, surrogates] of byName)
        expect([name, typed(`:${name}:`)]).toEqual([name, surrogates])
})

test('a skin tone suffix is part of the name', () => {
    const seen: string[] = []
    const text = ':+1::skin-tone-2:'
    typedShortcode(text, text.length, name => {
        seen.push(name)
        return undefined
    })
    expect(seen).toEqual(['+1::skin-tone-2'])
})

test('text that is not a closed shortcode of a known emoji stays', () => {
    expect(typed(':zzzz:')).toBeUndefined()
    expect(typed('10:x:')).toBeUndefined()
    expect(typed('12:30:')).toBeUndefined()
    expect(typed('<:x:')).toBeUndefined()
    expect(typed('a :x')).toBeUndefined()
    expect(typedShortcode('`a :x:` b', 6, lookup)).toBeUndefined()
})

test('shortcodes in sent text become characters outside code only', () => {
    const text = 'a :x: `:o:` 10:v: <:b:123> :+1: :nope:'
    expect(
        unicodeShortcodes(text, lookup).map(({ start, end, text: found }) => [
            text.slice(start, end),
            found,
        ]),
    ).toEqual([
        [':x:', '❌'],
        [':+1:', '👍'],
    ])
})

test('links stay as they are, typed or sent', () => {
    for (const text of [
        'https://a.b/:x:/c',
        'see https://a.b/q?:x:',
        '<https://a.b/:o:>',
        '[a :x: b](https://a.b/:x:)',
    ])
        expect(unicodeShortcodes(text, lookup)).toEqual([])
    expect(typed('https://a.b/:x:')).toBeUndefined()
    expect(unicodeShortcodes('https://a.b/ :x:', lookup)).toHaveLength(1)
})
