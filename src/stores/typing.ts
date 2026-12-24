import { createStore } from 'zustand/vanilla'
import { parseTypingIndicatorStyle } from '../core/discord/typingIndicatorStyle'
import { defineStore } from '../core/session'
import type {
    RawTypingIndicatorStyle,
    TypingIndicatorStyle,
} from '../core/discord/typingIndicatorStyle'
import type { RawMember } from './members'

declare module '../core/gateway/events' {
    interface GatewayEvents {
        TYPING_START: {
            channel_id: string
            guild_id?: string
            user_id: string
            timestamp: number
            /** Present in guilds, with the user. */
            member?: RawMember
            /** The typer's custom typing indicator, if they set one. */
            typing_indicator_style?: RawTypingIndicatorStyle | null
        }
    }
}

/** TypingStore: a typing user is dropped after 10 seconds without a renewal. */
const TYPING_TIMEOUT = 10_000

const NOBODY: readonly string[] = []

interface TypingState {
    /** By channel id, the users typing there in the order they started. The current user is never listed. */
    typing: Record<string, readonly string[]>
    /** By user id, the typing indicator style of their last TYPING_START (TypingStore.getCustomTypingIndicatorConfig). */
    styles: Record<string, TypingIndicatorStyle | null>
}

export const typingUserIds = (state: TypingState, channelId: string) =>
    state.typing[channelId] ?? NOBODY

/** TypingStore: who is typing where, from TYPING_START, until it times out or the user's message arrives. */
export const typingStore = defineStore('typing', session => {
    const store = createStore<TypingState>(() => ({ typing: {}, styles: {} }))
    const { dispatch } = session.gateway
    const timers = new Map<string, ReturnType<typeof setTimeout>>()

    const stop = (channelId: string, userId: string) => {
        const key = `${channelId}:${userId}`
        clearTimeout(timers.get(key))
        timers.delete(key)
        store.setState(state => {
            const users = state.typing[channelId]
            if (!users?.includes(userId)) return state
            const rest = users.filter(id => id !== userId)
            const { [channelId]: _removed, ...typing } = state.typing
            return {
                typing: rest.length ? { ...typing, [channelId]: rest } : typing,
            }
        })
    }

    const reset = () => {
        for (const timer of timers.values()) clearTimeout(timer)
        timers.clear()
        store.setState({ typing: {}, styles: {} })
    }
    dispatch.on('ISOCORD_READY_START', reset)
    dispatch.on('READY', reset)
    dispatch.on(
        'TYPING_START',
        ({ channel_id, user_id, typing_indicator_style }) => {
            // useTypingUserIds leaves the current user out; the gateway echoes their own typing back.
            if (user_id === session.userId) return
            const key = `${channel_id}:${user_id}`
            clearTimeout(timers.get(key))
            timers.set(
                key,
                setTimeout(() => stop(channel_id, user_id), TYPING_TIMEOUT),
            )
            store.setState(state => {
                const users = state.typing[channel_id] ?? NOBODY
                const typing = users.includes(user_id)
                    ? state.typing
                    : { ...state.typing, [channel_id]: [...users, user_id] }
                // Every event restates the style: one without it clears the last.
                const style = parseTypingIndicatorStyle(typing_indicator_style)
                const styles =
                    style === null && state.styles[user_id] == null
                        ? state.styles
                        : { ...state.styles, [user_id]: style }
                return typing === state.typing && styles === state.styles
                    ? state
                    : { typing, styles }
            })
        },
    )
    dispatch.on('MESSAGE_CREATE', message =>
        stop(message.channel_id, message.author.id),
    )

    return store
})
