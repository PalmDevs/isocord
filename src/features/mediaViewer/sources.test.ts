/// <reference types="bun" />
import { expect, test } from 'bun:test'
import { stubNativeModules } from '../chat/rows/nativeStubs'

await stubNativeModules()
const { messageSources } = await import('./sources')

const video = {
    url: 'https://example.com/clip.mp4',
    proxy_url: 'https://images-ext-1.discordapp.net/external/a/clip.mp4',
    width: 640,
    height: 360,
}

test('a linked video without a thumbnail opens on its own frame', () => {
    const { sources, embeds } = messageSources({
        embeds: [{ type: 'video', url: video.url, video }],
    })
    expect(embeds).toEqual([0])
    expect(sources[0]).toMatchObject({
        url: video.proxy_url,
        videoUrl: video.proxy_url,
        width: 640,
        height: 360,
        kind: 'video',
        file: video.url,
    })
})

test('a thumbnail is still the picture', () => {
    const thumbnail = {
        url: 'https://example.com/still.png',
        width: 1,
        height: 1,
    }
    const { sources } = messageSources({
        embeds: [{ type: 'video', url: video.url, video, thumbnail }],
    })
    expect(sources[0]).toMatchObject({
        url: thumbnail.url,
        videoUrl: video.proxy_url,
    })
})

test('a video the proxy does not serve has nothing to show', () => {
    const { embeds } = messageSources({
        embeds: [{ type: 'video', video: { ...video, proxy_url: undefined } }],
    })
    expect(embeds).toEqual([-1])
})
