import type { PendingGif } from '../state/ComposerContext'

/** Longest side of the largest rendition providers put in their link previews, which most GIFs have. */
const FULL_RENDITION_SIDE = 640

/**
 * Returns the size of a sent GIF's preview, shown until the server's embed replaces it: the embed's own size when
 * known. Klipy only tells the picker rendition's, so that one is scaled up to a full rendition.
 */
export function gifPreviewSize(gif: PendingGif): {
    width: number
    height: number
} {
    if (gif.embedWidth && gif.embedHeight)
        return { width: gif.embedWidth, height: gif.embedHeight }
    const longest = Math.max(gif.width, gif.height)
    if (longest <= 0) return { width: gif.width, height: gif.height }
    const scale = Math.max(1, FULL_RENDITION_SIDE / longest)
    return {
        width: Math.round(gif.width * scale),
        height: Math.round(gif.height * scale),
    }
}
