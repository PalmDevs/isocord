import { Endpoint } from '../core/api/paths'
import type { GuildEmoji, Sticker } from '../core/discord/expressionTypes'
import type { Session } from '../core/session'

/** An emoji or sticker with the member who uploaded it, as the list endpoints return it. */
export interface Uploader {
    id: string
    username: string
    global_name?: string | null
    avatar: string | null
}
export type EmojiWithUser = GuildEmoji & { user?: Uploader }
export type StickerWithUser = Sticker & { user?: Uploader }

/** The sticker file to upload (React Native's FormData file). */
export interface StickerFile {
    uri: string
    name: string
    type: string
}

/** The gateway's GUILD_EMOJIS_UPDATE / GUILD_STICKERS_UPDATE bring every result below to the expressions store. */

/** GET /guilds/:id/emojis: the emojis with their uploaders. */
export const fetchGuildEmojis = (session: Session, guildId: string) =>
    session.rest.get<EmojiWithUser[]>(Endpoint.guildEmojis(guildId))

/** Uploads an emoji (`image` is a data URI). */
export const uploadEmoji = (
    session: Session,
    guildId: string,
    name: string,
    image: string,
) =>
    session.rest.post(Endpoint.guildEmojis(guildId), {
        body: { name, image, roles: [] },
    })

export const renameEmoji = (
    session: Session,
    guildId: string,
    emojiId: string,
    name: string,
) =>
    session.rest.patch(Endpoint.guildEmoji(guildId, emojiId), {
        body: { name },
    })

export const deleteEmoji = (
    session: Session,
    guildId: string,
    emojiId: string,
) => session.rest.delete(Endpoint.guildEmoji(guildId, emojiId))

/** GET /guilds/:id/stickers: the stickers with their uploaders. */
export const fetchGuildStickers = (session: Session, guildId: string) =>
    session.rest.get<StickerWithUser[]>(Endpoint.guildStickers(guildId))

/** Uploads a sticker: a multipart form. `tags` is the related emoji. */
export function uploadSticker(
    session: Session,
    guildId: string,
    file: StickerFile,
    fields: { name: string; tags: string; description: string },
) {
    const form = new FormData()
    form.append('file', file as unknown as Blob)
    form.append('name', fields.name)
    form.append('tags', fields.tags)
    form.append('description', fields.description)
    return session.rest.post(Endpoint.guildStickers(guildId), { body: form })
}

export const updateSticker = (
    session: Session,
    guildId: string,
    stickerId: string,
    fields: { name: string; tags: string; description: string },
) =>
    session.rest.patch(Endpoint.guildSticker(guildId, stickerId), {
        body: fields,
    })

export const deleteSticker = (
    session: Session,
    guildId: string,
    stickerId: string,
) => session.rest.delete(Endpoint.guildSticker(guildId, stickerId))
