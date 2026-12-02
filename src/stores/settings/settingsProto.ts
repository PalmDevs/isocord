import { strFromU8, strToU8 } from 'fflate'
import {
    base64ToBytes,
    concatBytes,
    readFields,
    readFixed64s,
    writeBytesField,
    writeFixed64Field,
    writeFixed64s,
    writeVarintField,
} from '../../core/protobuf'
import type { ProtoField } from '../../core/protobuf'

// The PreloadedUserSettings protobuf: one descriptor per setting, for reading, saving and the optimistic apply.

/** UserSettingsTypes.PRELOADED_USER_SETTINGS, the `settings-proto` type. */
export const PRELOADED_SETTINGS = 1

/** GUILD_FOLDERS: the `guild_folders` category. */
const GUILD_FOLDERS = 14

type ProtoValue = ProtoField[1]

/** How a field's value is encoded. */
interface Codec<T> {
    /** Decodes a present field. Undefined keeps the current value. */
    read: (raw: ProtoValue) => T | undefined
    /** Decodes all occurrences of a repeated field when present. */
    readAll?: (entries: ProtoValue[]) => T | undefined
    /** Encodes the field, or nothing for the default. */
    write: (field: number, value: T) => Uint8Array
}

/** One setting: `path` is the category and the field in it. */
export interface SettingDescriptor<T> {
    path: readonly [category: number, field: number]
    codec: Codec<T>
    /** The value when the category comes without the field. Absent keeps the current value. */
    default?: T
}

type Descriptors<State> = {
    [K in keyof State]-?: SettingDescriptor<NonNullable<State[K]>>
}

const EMPTY = new Uint8Array()

const fieldOf = (bytes: Uint8Array, number: number): ProtoValue | undefined =>
    readFields(bytes).find(([n]) => n === number)?.[1]

/** A google.protobuf wrapper's value, its field 1. */
const wrapped = (raw: ProtoValue) =>
    raw instanceof Uint8Array ? fieldOf(raw, 1) : undefined

const enumCodec: Codec<number> = {
    read: raw => Number(raw),
    write: (field, value) =>
        value ? writeVarintField(field, BigInt(value)) : EMPTY,
}

const boolCodec: Codec<boolean> = {
    read: raw => raw === 1n,
    write: (field, value) => (value ? writeVarintField(field, 1n) : EMPTY),
}

/** BoolValue: an empty wrapper is false. */
const boolValueCodec: Codec<boolean> = {
    read: raw => wrapped(raw) === 1n,
    write: (field, value) =>
        writeBytesField(field, value ? writeVarintField(1, 1n) : EMPTY),
}

/** UInt32Value: an empty wrapper is 0. */
const uint32ValueCodec: Codec<number> = {
    read: raw => Number(wrapped(raw) ?? 0n),
    write: (field, value) =>
        writeBytesField(
            field,
            value ? writeVarintField(1, BigInt(value)) : EMPTY,
        ),
}

/** UInt64Value as a decimal string. */
const uint64ValueCodec: Codec<string> = {
    read: raw => String(wrapped(raw) ?? 0n),
    write: (field, value) =>
        writeBytesField(field, writeVarintField(1, BigInt(value))),
}

/** StringValue: an empty wrapper is "". */
const stringValueCodec: Codec<string> = {
    read: raw => {
        const value = wrapped(raw)
        return value instanceof Uint8Array ? strFromU8(value) : ''
    },
    write: (field, value) =>
        writeBytesField(
            field,
            value ? writeBytesField(1, strToU8(value)) : EMPTY,
        ),
}

/** The "0" fixed64 the reference writes for an unset emoji id, or an expiry that never clears. */
export const UNSET_FIXED64 = '0'

/** Returns a fixed64 field as a decimal string. */
const fixed64Of = (raw: ProtoValue | undefined) =>
    raw instanceof Uint8Array ? readFixed64s(raw)[0] : undefined

/** A fixed64 as a decimal string. "0" is the default. */
const fixed64Codec: Codec<string> = {
    read: fixed64Of,
    write: (field, value) =>
        value !== UNSET_FIXED64 ? writeFixed64Field(field, value) : EMPTY,
}

/** Repeated fixed64 (packed or unpacked) as decimal strings. */
const fixed64ListCodec: Codec<string[]> = {
    read: raw => (raw instanceof Uint8Array ? readFixed64s(raw) : []),
    readAll: entries =>
        entries.flatMap(entry =>
            entry instanceof Uint8Array ? readFixed64s(entry) : [],
        ),
    write: (field, value) =>
        value.length > 0 ? writeBytesField(field, writeFixed64s(value)) : EMPTY,
}

/** The chat related user settings (PreloadedUserSettings.text_and_images) the expression picker depends on. */
export interface TextAndImagesSettings {
    /** Default skin tone: a modifier character, empty for none. */
    diversitySurrogate?: string
    animateEmoji?: boolean
    /** 0 always, 1 on interaction, 2 never. */
    animateStickers?: number
    convertEmoticons?: boolean
    expressionSuggestionsEnabled?: boolean
}

/** The top-level settings the store holds, by state key. */
export interface UserSettings {
    /** Raw SwipeRightToLeftMode. */
    swipeRightToLeftMode?: number
    /** Developer mode: shows IDs to copy in menus. */
    developerMode?: boolean
    /** ShowInAppNotifications: in-app notifications for new messages. Unset means on. */
    showInAppNotifications?: boolean
    /** ReactionNotificationType: whose reactions notify. */
    reactionNotifications?: number
    /** CustomStatusPushNotificationType: whether friends' new custom statuses notify. */
    customStatusPushNotifications?: number
    /** The account's chosen language. Unset means the system's. */
    locale?: string
    /** StatusSettings.status: the chosen status, empty or "unknown" for online. */
    status?: string
    /** StatusSettings.status_expires_at_ms: epoch milliseconds when the status goes back to online. "0" never does. */
    statusExpiresAtMs?: string
    /** StatusSettings.status_created_at_ms: epoch milliseconds when the status was chosen. */
    statusCreatedAtMs?: string
    /** SafetySettings: an ignored user's profile opens without the "Show Profile?" sheet. */
    ignoreProfileSpeedbumpDisabled?: boolean
    /** PrivacySettings.restricted_guild_ids: guilds where DMs from members are blocked. */
    restrictedGuildIds?: string[]
    /** PrivacySettings.message_request_restricted_guild_ids: guilds where message requests are blocked. */
    messageRequestRestrictedGuildIds?: string[]
    /** HideFriendRequestNotes: personalized messages of incoming requests don't show. */
    hideFriendRequestNotes?: boolean
}

/** UserSettings definitions in the reference's user_settings module. */
export const USER_SETTINGS: Descriptors<UserSettings> = {
    // ChatGestureSettings: UNSET (0) means REPLY.
    swipeRightToLeftMode: { path: [13, 13], codec: enumCodec, default: 0 },
    developerMode: { path: [13, 2], codec: boolCodec, default: false },
    showInAppNotifications: {
        path: [7, 1],
        codec: boolValueCodec,
        default: true,
    },
    reactionNotifications: { path: [7, 7], codec: enumCodec, default: 0 },
    customStatusPushNotifications: {
        path: [7, 9],
        codec: enumCodec,
        default: 0,
    },
    // LocaleStore sends it as X-Discord-Locale.
    locale: { path: [12, 1], codec: stringValueCodec },
    // `status` (11) `status` (1), read by SelfPresenceStore for the presence update.
    status: { path: [11, 1], codec: stringValueCodec },
    // `status` (11) `status_expires_at_ms` (4): UserSettings.StatusExpiresAtSetting.
    statusExpiresAtMs: {
        path: [11, 4],
        codec: fixed64Codec,
        default: UNSET_FIXED64,
    },
    // `status` (11) `status_created_at_ms` (5): UserSettings.StatusCreatedAtSetting.
    statusCreatedAtMs: { path: [11, 5], codec: uint64ValueCodec },
    // `safety_settings` (21) `ignore_profile_speedbump_disabled` (2).
    ignoreProfileSpeedbumpDisabled: {
        path: [21, 2],
        codec: boolCodec,
        default: false,
    },
    // `privacy` (8) `restricted_guild_ids` (3) and `message_request_restricted_guild_ids` (16).
    restrictedGuildIds: {
        path: [8, 3],
        codec: fixed64ListCodec,
        default: [],
    },
    messageRequestRestrictedGuildIds: {
        path: [8, 16],
        codec: fixed64ListCodec,
        default: [],
    },
    // `privacy` (8) `hide_friend_request_notes` (33).
    hideFriendRequestNotes: {
        path: [8, 33],
        codec: boolValueCodec,
        default: false,
    },
}

/** `text_and_images` (6). A partial update keeps the fields it lacks. */
export const TEXT_AND_IMAGES: Descriptors<TextAndImagesSettings> = {
    diversitySurrogate: { path: [6, 1], codec: stringValueCodec },
    animateEmoji: { path: [6, 14], codec: boolValueCodec },
    animateStickers: { path: [6, 15], codec: uint32ValueCodec },
    convertEmoticons: { path: [6, 21], codec: boolValueCodec },
    expressionSuggestionsEnabled: { path: [6, 22], codec: boolValueCodec },
}

/** A custom status: its text, emoji and when it clears. */
export interface CustomStatus {
    text: string
    emoji?: { id?: string | null; name: string; animated?: boolean }
    /** Epoch milliseconds as a decimal string. Absent or "0" never clears (ClearAfterValues.DONT_CLEAR). */
    expiresAtMs?: string
}

/** CustomStatus field numbers. */
const CustomStatusField = {
    TEXT: 1,
    EMOJI_ID: 2,
    EMOJI_NAME: 3,
    EXPIRES_AT_MS: 4,
    CREATED_AT_MS: 5,
} as const

/** Returns a string field. */
const stringOf = (raw: ProtoValue | undefined) =>
    raw instanceof Uint8Array ? strFromU8(raw) : ''

/** Decodes a CustomStatus message. */
function readCustomStatus(raw: ProtoValue): CustomStatus | undefined {
    if (!(raw instanceof Uint8Array)) return undefined
    const emojiId = fixed64Of(fieldOf(raw, CustomStatusField.EMOJI_ID))
    const emojiName = stringOf(fieldOf(raw, CustomStatusField.EMOJI_NAME))
    return {
        text: stringOf(fieldOf(raw, CustomStatusField.TEXT)),
        emoji: emojiName
            ? {
                  id: emojiId && emojiId !== UNSET_FIXED64 ? emojiId : null,
                  name: emojiName,
              }
            : undefined,
        expiresAtMs: fixed64Of(fieldOf(raw, CustomStatusField.EXPIRES_AT_MS)),
    }
}

/**
 * CustomStatus { string text = 1; fixed64 emoji_id = 2; string emoji_name = 3; fixed64 expires_at_ms = 4;
 * fixed64 created_at_ms = 5; }. Null clears it.
 */
const customStatusCodec: Codec<CustomStatus | null> = {
    read: readCustomStatus,
    write: (field, value) => {
        if (!value) return EMPTY
        const { text, emoji, expiresAtMs } = value
        return writeBytesField(
            field,
            concatBytes([
                text
                    ? writeBytesField(CustomStatusField.TEXT, strToU8(text))
                    : EMPTY,
                emoji?.id
                    ? writeFixed64Field(CustomStatusField.EMOJI_ID, emoji.id)
                    : EMPTY,
                emoji
                    ? writeBytesField(
                          CustomStatusField.EMOJI_NAME,
                          strToU8(emoji.name),
                      )
                    : EMPTY,
                expiresAtMs && expiresAtMs !== UNSET_FIXED64
                    ? writeFixed64Field(
                          CustomStatusField.EXPIRES_AT_MS,
                          expiresAtMs,
                      )
                    : EMPTY,
                writeFixed64Field(
                    CustomStatusField.CREATED_AT_MS,
                    String(Date.now()),
                ),
            ]),
        )
    },
}

/** `status` (11) `custom_status` (2): UserSettings.CustomStatusSetting. */
export const CUSTOM_STATUS: SettingDescriptor<CustomStatus | null> = {
    path: [11, 2],
    codec: customStatusCodec,
}

/** Returns the saved custom status from the encoded categories (CustomStatusSetting.getSetting). */
export function savedCustomStatus(
    categories: Record<number, string> | undefined,
): CustomStatus | undefined {
    const [category, field] = CUSTOM_STATUS.path
    const encoded = categories?.[category]
    if (!encoded) return undefined
    const raw = fieldOf(base64ToBytes(encoded), field)
    return raw === undefined ? undefined : readCustomStatus(raw)
}

/**
 * Reads the settings `descriptors` describe from a PreloadedUserSettings message's categories, by
 * number. Only the settings whose category is present and whose value is known are returned.
 */
export function readSettings<State>(
    categories: ReadonlyMap<number, Uint8Array>,
    descriptors: Descriptors<State>,
): Partial<State> {
    const result: Partial<State> = {}
    for (const key of Object.keys(descriptors) as (keyof State)[]) {
        const { path, codec, default: fallback } = descriptors[key]
        const category = categories.get(path[0])
        if (!category) continue
        const entries = readFields(category)
            .filter(([n]) => n === path[1])
            .map(([, v]) => v)
        const value =
            entries.length === 0
                ? fallback
                : codec.readAll
                  ? codec.readAll(entries)
                  : codec.read(entries[0]!)
        if (value !== undefined) result[key] = value as State[keyof State]
    }
    return result
}

/** Returns the encoded field of one setting, empty for its default. */
export const writeSetting = <T>(descriptor: SettingDescriptor<T>, value: T) =>
    descriptor.codec.write(descriptor.path[1], value)

export interface GuildFolder {
    /** Absent for a guild that sits in the list on its own. */
    id?: string
    name?: string
    /** RGB integer. */
    color?: number
    guildIds: string[]
}

/**
 * Reads `guild_folders` (field 14):
 *   GuildFolders { repeated GuildFolder folders = 1; }
 *   GuildFolder { repeated fixed64 guild_ids = 1; Int64Value id = 2; StringValue name = 3; UInt64Value color = 4; }
 * Returns undefined when the message does not carry the field (partial updates).
 */
export function parseFolders(
    categories: ReadonlyMap<number, Uint8Array>,
): GuildFolder[] | undefined {
    const container = categories.get(GUILD_FOLDERS)
    if (!container) return undefined
    const folders: GuildFolder[] = []
    for (const [number, value] of readFields(container)) {
        if (number !== 1 || !(value instanceof Uint8Array)) continue
        const folder: GuildFolder = { guildIds: [] }
        for (const [key, raw] of readFields(value)) {
            if (!(raw instanceof Uint8Array)) continue
            if (key === 1) folder.guildIds.push(...readFixed64s(raw))
            // Fields 2 to 4 are wrapper messages holding the value in their field 1.
            const inner = key > 1 ? fieldOf(raw, 1) : undefined
            if (key === 2 && typeof inner === 'bigint')
                folder.id = String(inner)
            if (key === 3 && inner instanceof Uint8Array)
                folder.name = strFromU8(inner)
            if (key === 4 && typeof inner === 'bigint')
                folder.color = Number(inner)
        }
        folders.push(folder)
    }
    return folders
}

/** Encodes a PreloadedUserSettings message holding only `guild_folders`, the way the reference's `saveGuildFolders` does. */
export function encodeFolders(folders: GuildFolder[]): Uint8Array {
    const messages = folders.map(folder => {
        const parts = [writeBytesField(1, writeFixed64s(folder.guildIds))]
        if (folder.id !== undefined)
            parts.push(
                writeBytesField(2, writeVarintField(1, BigInt(folder.id))),
            )
        if (folder.name)
            parts.push(
                writeBytesField(3, writeBytesField(1, strToU8(folder.name))),
            )
        if (folder.color != null)
            parts.push(
                writeBytesField(4, writeVarintField(1, BigInt(folder.color))),
            )
        return writeBytesField(1, concatBytes(parts))
    })
    return writeBytesField(GUILD_FOLDERS, concatBytes(messages))
}

/** Splits a base64 PreloadedUserSettings message into its categories, by field number. */
export function readCategories(proto: string): Map<number, Uint8Array> {
    const categories = new Map<number, Uint8Array>()
    for (const [number, value] of readFields(base64ToBytes(proto)))
        if (value instanceof Uint8Array) categories.set(number, value)
    return categories
}
