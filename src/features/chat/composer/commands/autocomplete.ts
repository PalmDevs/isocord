import { useEffect } from 'react'
import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../../../../core/api/paths'
import { InteractionType } from '../../../../core/discord/components'
import { logger } from '../../../../core/log'
import { useSession, useSessionStore } from '../../../../core/react'
import { defineStore } from '../../../../core/session'
import { channelsStore } from '../../../../stores/channels/channels'
import { createNonce } from '../outbox/outbox'
import { interactionData } from './payload'
import type { Session } from '../../../../core/session'
import type { CommandChoice } from '../../../../stores/commandIndex'
import type { CommandDraft, OptionDraft } from './commandStore'

const log = logger('CommandAutocomplete')

/** ApplicationCommandConstants.AUTOCOMPLETE_OPTION_DEBOUNCE_TIME. */
const AUTOCOMPLETE_DEBOUNCE_MS = 500
/** performAutocomplete's request timeout. */
const REQUEST_TIMEOUT_MS = 3000

export interface AutocompleteChoice extends CommandChoice {
    name_localized?: string
}

interface AutocompleteEntry {
    nonce: string
    /** Undefined while the application has not answered. */
    choices?: AutocompleteChoice[]
}

declare module '../../../../core/gateway/events' {
    interface GatewayEvents {
        APPLICATION_COMMAND_AUTOCOMPLETE_RESPONSE: {
            nonce: string
            choices: AutocompleteChoice[]
        }
    }
}

/**
 * ApplicationCommandAutocompleteStore: the choices applications gave, by `autocompleteKey`. A failed request or
 * interaction lists none, as the reference's does.
 */
export const commandAutocompleteStore = defineStore(
    'commandAutocomplete',
    session => {
        const store = createStore<{
            entries: Record<string, AutocompleteEntry>
        }>(() => ({ entries: {} }))
        const answer = (nonce: string, choices: AutocompleteChoice[]) =>
            store.setState(state => {
                const key = Object.keys(state.entries).find(
                    other => state.entries[other]?.nonce === nonce,
                )
                return key
                    ? {
                          entries: {
                              ...state.entries,
                              [key]: { nonce, choices },
                          },
                      }
                    : state
            })
        const { dispatch } = session.gateway
        dispatch.on(
            'APPLICATION_COMMAND_AUTOCOMPLETE_RESPONSE',
            ({ nonce, choices }) => answer(nonce, choices),
        )
        dispatch.on('INTERACTION_FAILURE', ({ nonce }) => {
            if (nonce) answer(nonce, [])
        })
        return store
    },
)

/** An option's value in the cache key: what is typed, and what is picked. */
function valueKey(value: OptionDraft | undefined): string {
    const picked = value?.picked
    if (!picked) return value?.text ?? ''
    return picked.kind === 'choice' ? String(picked.value) : picked.id
}

/** performAutocomplete's cache key: the channel, option and query, and the other options' values. */
export function autocompleteKey(
    channelId: string,
    draft: CommandDraft,
    name: string,
): string {
    const others = draft.command.options
        .filter(option => option.name !== name)
        .map(option => `${option.name}=${valueKey(draft.values[option.name])}`)
    return [
        channelId,
        draft.command.key,
        name,
        draft.values[name]?.text ?? '',
        ...others,
    ].join('\0')
}

/** performAutocomplete: asks the command's application for choices, unless they are held or on their way. */
async function requestChoices(
    session: Session,
    channelId: string,
    draft: CommandDraft,
    name: string,
): Promise<void> {
    const store = session.get(commandAutocompleteStore)
    const key = autocompleteKey(channelId, draft, name)
    const data = interactionData(draft, { focused: name })
    const sessionId = session.gateway.currentSessionId
    if (store.getState().entries[key] || !data || !sessionId) return
    const nonce = createNonce()
    store.setState(state => ({
        entries: { ...state.entries, [key]: { nonce } },
    }))
    const timeout = new AbortController()
    const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS)
    try {
        await session.rest.post(Endpoint.interactions, {
            signal: timeout.signal,
            body: {
                type: InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE,
                application_id: draft.command.applicationId,
                guild_id: session.get(channelsStore).getState().channels[
                    channelId
                ]?.guild_id,
                channel_id: channelId,
                session_id: sessionId,
                data,
                nonce,
            },
        })
    } catch (error) {
        log.warn(`Autocomplete failed: ${String(error)}`)
        store.setState(state => ({
            entries: { ...state.entries, [key]: { nonce, choices: [] } },
        }))
    } finally {
        clearTimeout(timer)
    }
}

/**
 * The application's choices for the focused autocomplete option, asked for once typing pauses. Undefined while
 * they are on their way.
 */
export function useAutocompleteChoices(
    channelId: string,
    draft: CommandDraft | undefined,
    name: string | null,
): AutocompleteChoice[] | undefined {
    const session = useSession()
    const key = draft && name ? autocompleteKey(channelId, draft, name) : ''
    const choices = useSessionStore(
        commandAutocompleteStore,
        state => state.entries[key]?.choices,
    )
    const latest = { draft, name }
    // biome-ignore lint/correctness/useExhaustiveDependencies: the key stands for the draft and option
    useEffect(() => {
        const { draft: current, name: option } = latest
        if (!current || !option) return
        const timer = setTimeout(
            () => void requestChoices(session, channelId, current, option),
            current.values[option]?.text ? AUTOCOMPLETE_DEBOUNCE_MS : 0,
        )
        return () => clearTimeout(timer)
    }, [session, channelId, key])
    return choices
}
