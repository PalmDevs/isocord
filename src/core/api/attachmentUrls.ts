import { CDN_BASE, MEDIA_BASE } from '../constants'
import { Endpoint } from './paths'
import type { Session } from '../session'

/** The `ex` query parameter of a signed attachment URL: its expiry, in hex seconds. */
const EXPIRY_PARAM = /[?&]ex=([0-9a-f]+)/i
/** AttachmentUrlUtils refreshes a URL that expires within the hour. */
const REFRESH_AHEAD_MS = 60 * 60 * 1000
const MS_PER_SECOND = 1000

/** shouldRefreshAttachmentUrl: true when the URL has no expiry or expires within the hour. */
function shouldRefresh(url: string): boolean {
    const expiry = Number.parseInt(url.match(EXPIRY_PARAM)?.[1] ?? '', 16)
    return (
        Number.isNaN(expiry) ||
        expiry * MS_PER_SECOND <= Date.now() + REFRESH_AHEAD_MS
    )
}

/** AttachmentUrlConstants.ATTACHMENT_PATH_PREFIXES */
const ATTACHMENT_PATH_PREFIXES = ['/attachments/', '/ephemeral-attachments/']
/** Media proxy path of external images, which are never signed. */
const EXTERNAL_PATH_PREFIX = '/external/'
/** The host and the path of an http(s) URL. */
const URL_PARTS = /^https?:\/\/([^/?#:]+)[^/?#]*([^?#]*)/i

/** The reference's host match: the host, a subdomain of it, or a numbered sibling such as `cdn-2.discordapp.com`. */
function isAttachmentHost(hostname: string): boolean {
    return [CDN_BASE, MEDIA_BASE].some(base => {
        const host = base.replace(/^https?:\/\//i, '')
        if (!host) return false
        if (hostname === host || hostname.endsWith(`.${host}`)) return true
        const dot = host.indexOf('.')
        const label = hostname.indexOf('.')
        if (dot === -1 || label === -1) return false
        if (hostname.slice(label + 1) !== host.slice(dot + 1)) return false
        const prefix = `${host.slice(0, dot)}-`
        const first = hostname.slice(0, label)
        return first.startsWith(prefix) && first.length > prefix.length
    })
}

/** isRefreshableAttachmentUrl: a signed attachment on the CDN or the media proxy. */
function isRefreshableAttachmentUrl(url: string): boolean {
    const [, host, path] = url.match(URL_PARTS) ?? []
    if (!host || path === undefined || !isAttachmentHost(host)) return false
    if (path.startsWith(EXTERNAL_PATH_PREFIX)) return false
    return (
        EXPIRY_PARAM.test(url) ||
        ATTACHMENT_PATH_PREFIXES.some(prefix => path.startsWith(prefix))
    )
}

/** isAttachmentExpired: an attachment's URL is unsigned or expires within the hour. */
export const isAttachmentUrlExpired = shouldRefresh

/** isEmbedMediaExpiredAttachment: an embed's media is a signed attachment that expires within the hour. */
export const isEmbedMediaUrlExpired = (url: string): boolean =>
    isRefreshableAttachmentUrl(url) && shouldRefresh(url)

/**
 * AttachmentUrlUtils.maybeRefreshAttachmentUrl: the attachment URL, re-signed first when it has expired or is about
 * to (POST /attachments/refresh-urls, read-only). Falls back to the URL as given.
 */
export async function maybeRefreshAttachmentUrl(
    session: Session,
    url: string,
): Promise<string> {
    if (!shouldRefresh(url)) return url
    try {
        const { refreshed_urls } = await session.rest.post<{
            refreshed_urls: { original: string; refreshed: string }[]
        }>(Endpoint.attachmentsRefreshUrls, {
            body: { attachment_urls: [url] },
        })
        return refreshed_urls[0]?.refreshed ?? url
    } catch {
        return url
    }
}
