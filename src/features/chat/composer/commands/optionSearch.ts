import { ChannelType } from '../../../../core/discord/channelType'
import { CommandOptionType } from '../../../../core/discord/commands'
import { isThread } from '../../../../stores/channels/channels'
import {
    channelItems,
    fuzzysearch,
    MAX_RESULTS,
    roleItems,
    userItems,
} from '../suggestions/search'
import { fixedChoices } from './values'
import type {
    CommandChoice,
    CommandOption,
} from '../../../../stores/commandIndex'
import type { Item, SearchScope } from '../suggestions/search'

/** What an option's field suggests: people, roles or channels, or choices. */
export type OptionSuggestions =
    | { kind: 'items'; items: Item[] }
    | { kind: 'choices'; choices: ReadonlyArray<CommandChoice> }

/** Whether the option asks its application for choices. */
export const isAutocomplete = (option: CommandOption) =>
    !!option.autocomplete &&
    (option.type === CommandOptionType.STRING ||
        option.type === CommandOptionType.INTEGER ||
        option.type === CommandOptionType.NUMBER)

/** AutocompleteUtils.queryChoiceResults: the choices whose names hold the query's characters in order. */
function matchingChoices(
    choices: ReadonlyArray<CommandChoice>,
    query: string,
): ReadonlyArray<CommandChoice> {
    const lowered = query.toLowerCase()
    return choices.filter(choice =>
        fuzzysearch(lowered, choice.name.toLowerCase()),
    )
}

/**
 * The people who may be picked: in a server any member (queryGuildUsers), else the channel's recipients. A thread's
 * are its parent's, as for `@` mentions.
 */
function users(scope: SearchScope, query: string): Item[] {
    const { channel, channels } = scope
    const parent =
        isThread(channel) && channel.parent_id
            ? (channels[channel.parent_id] ?? channel)
            : channel
    return userItems(scope, parent, query, true)
}

/** An option without `channel_types` takes any channel, categories included. */
const ANY_CHANNEL_TYPE: number[] = Object.values(ChannelType)

/** Returns the server's channels of the option's `channel_types`, the current one first. */
function channels(
    scope: SearchScope,
    option: CommandOption,
    query: string,
): Item[] {
    if (!scope.guild) return []
    return channelItems(
        scope,
        scope.guild,
        query,
        option.channel_types ?? ANY_CHANNEL_TYPE,
        scope.channelId,
    )
}

/** People, then roles, ten in all, with room kept for up to half of them to be roles. */
function mentionables(scope: SearchScope, query: string): Item[] {
    const roles = scope.guild ? roleItems(scope.guild, query, true) : []
    const people = users(scope, query).slice(
        0,
        MAX_RESULTS - Math.min(roles.length, MAX_RESULTS / 2),
    )
    return [...people, ...roles].slice(0, MAX_RESULTS)
}

/**
 * getApplicationCommandOptionQueryOptions: what the field of an option suggests for `query`. Null for a field of
 * free text or numbers, and for one that asks its application (`isAutocomplete`).
 */
export function optionSuggestions(
    scope: SearchScope,
    option: CommandOption,
    query: string,
): OptionSuggestions | null {
    const lowered = query.toLocaleLowerCase()
    const choices = fixedChoices(option)
    if (choices)
        return { kind: 'choices', choices: matchingChoices(choices, query) }
    const roles = () =>
        scope.guild ? roleItems(scope.guild, lowered, true) : []
    switch (option.type) {
        case CommandOptionType.USER:
            return { kind: 'items', items: users(scope, lowered) }
        case CommandOptionType.ROLE:
            return { kind: 'items', items: roles().slice(0, MAX_RESULTS) }
        case CommandOptionType.MENTIONABLE:
            return { kind: 'items', items: mentionables(scope, lowered) }
        case CommandOptionType.CHANNEL:
            return { kind: 'items', items: channels(scope, option, lowered) }
        default:
            return null
    }
}
