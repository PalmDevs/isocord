import { createStore } from 'zustand/vanilla'
import { GuildNsfwLevel } from '../core/discord/guild'
import { defineStore } from '../core/session'
import { readJson, writeJson } from '../core/storage'
import { isNsfwChannel, isSpoilerChannel } from './channels/channelTraits'
import type { Session } from '../core/session'
import type { Channel } from './channels/channels'
import type { Guild } from './guilds'

/** GuildNSFWAgreeStore and ChannelSpoilerAgreeStore: what the user agreed to see, by id. */
interface ContentGatesState {
    nsfwGuilds: Record<string, true>
    spoilerChannels: Record<string, true>
}

const STORAGE_KEY = 'contentGates'

/**
 * The guilds whose age-restricted content the user agreed to see, and the spoiler channels they revealed. Kept on
 * the device per account. The reference keeps the guilds device-wide.
 */
export const contentGatesStore = defineStore('contentGates', session => {
    const store = createStore<ContentGatesState>(() => ({
        nsfwGuilds: {},
        spoilerChannels: {},
        ...readJson<Partial<ContentGatesState>>(session.storage, STORAGE_KEY),
    }))
    store.subscribe(state => writeJson(session.storage, STORAGE_KEY, state))
    return store
})

/** GuildActionCreators.nsfwAgree. */
export function agreeNsfw(session: Session, guildId: string): void {
    session.get(contentGatesStore).setState(state => ({
        nsfwGuilds: { ...state.nsfwGuilds, [guildId]: true },
    }))
}

/** GuildActionCreators.spoilerAgree. */
export function agreeSpoiler(session: Session, channelId: string): void {
    session.get(contentGatesStore).setState(state => ({
        spoilerChannels: { ...state.spoilerChannels, [channelId]: true },
    }))
}

/** GuildActionCreators.clearSpoilerAgree: Re-hide Spoiler Channel. */
export function clearSpoilerAgree(session: Session, channelId: string): void {
    session.get(contentGatesStore).setState(state => {
        const { [channelId]: _, ...spoilerChannels } = state.spoilerChannels
        return { spoilerChannels }
    })
}

/** GuildRecord.isGuildNSFW, without the server-nsfw-level experiment, which is off by default. */
export const isGuildNsfw = (guild: Guild | undefined): boolean => {
    const level = guild?.ownerConfiguredContentLevel ?? GuildNsfwLevel.DEFAULT
    return (
        level === GuildNsfwLevel.EXPLICIT ||
        level === GuildNsfwLevel.AGE_RESTRICTED
    )
}

/** useChannelContentGate's kinds: the age gate of a guild, or the spoiler gate of a channel. */
export type ContentGate =
    | { kind: 'nsfw'; guildId: string; channelId: string }
    /** `channelId` is the spoiler channel: the channel itself, or the parent of a thread. */
    | { kind: 'spoiler'; channelId: string }

/** What decides a channel's gate. `nsfwAllowed` is the current user's `nsfw_allowed`. */
export interface ContentGateInput {
    channel: Channel | undefined
    parent: Channel | undefined
    guild: Guild | undefined
    nsfwAllowed: boolean | null | undefined
    agreed: ContentGatesState
}

/**
 * useChannelContentGate: the age gate before the spoiler gate, for guild channels only. No age verification, so
 * agreeing is enough (AgeGateUtils.isChannelContentGated, SpoilerChannelUtils.useGetSpoilerGatingChannelId).
 */
export function contentGateOf({
    channel,
    parent,
    guild,
    nsfwAllowed,
    agreed,
}: ContentGateInput): ContentGate | undefined {
    const guildId = channel?.guild_id
    if (!channel || guildId === undefined) return undefined
    const nsfwAgreed =
        agreed.nsfwGuilds[guildId] === true && nsfwAllowed !== false
    if (!nsfwAgreed && (isNsfwChannel(channel) || isGuildNsfw(guild)))
        return { kind: 'nsfw', guildId, channelId: channel.id }
    const spoiler = isSpoilerChannel(channel)
        ? channel
        : parent && isSpoilerChannel(parent)
          ? parent
          : undefined
    if (spoiler && agreed.spoilerChannels[spoiler.id] !== true)
        return { kind: 'spoiler', channelId: spoiler.id }
    return undefined
}
