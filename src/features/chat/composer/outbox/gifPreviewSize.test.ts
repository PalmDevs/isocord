import { expect, test } from 'bun:test'
import { gifPreviewSize } from './gifPreviewSize'

const gif = { url: '', src: '', width: 220, height: 110 }

test('a known embed size is kept, also when it is small', () => {
    expect(
        gifPreviewSize({ ...gif, embedWidth: 281, embedHeight: 374 }),
    ).toEqual({ width: 281, height: 374 })
})

test('a picker rendition is scaled up to a full one', () => {
    expect(gifPreviewSize(gif)).toEqual({ width: 640, height: 320 })
})

test('a larger rendition is not scaled down', () => {
    expect(gifPreviewSize({ ...gif, width: 800, height: 400 })).toEqual({
        width: 800,
        height: 400,
    })
})

test('a missing size stays missing', () => {
    expect(gifPreviewSize({ ...gif, width: 0, height: 0 })).toEqual({
        width: 0,
        height: 0,
    })
})
