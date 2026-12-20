import { CommandOptionType } from '../../../../core/discord/commands'
import { t } from '../../../../i18n'
import { channelsStore } from '../../../../stores/channels/channels'
import { guildsStore } from '../../../../stores/guilds'
import { membersStore } from '../../../../stores/members'
import { usersStore } from '../../../../stores/users'
import { sessionNameOf } from '../../../names/names'
import { toast } from '../toast'
import { fetchChannelCommands } from './catalog'
import { startCommand } from './commandStore'
import { BOOLEAN_CHOICES } from './values'
import type { Session } from '../../../../core/session'
import type {
    CommandOption,
    IndexCommand,
} from '../../../../stores/commandIndex'
import type { OptionDraft, PickedValue } from './commandStore'

/** An option of MESSAGE_INTERACTION_DATA, as the command was run. */
export interface InteractionDataOption {
    type: number
    name: string
    value?: string | number | boolean
    options?: InteractionDataOption[]
}

/** MESSAGE_INTERACTION_DATA: the command an interaction's response answered, with its options. */
export interface MessageInteractionData {
    id: string
    name: string
    type: number
    options?: InteractionDataOption[]
    application_command?: IndexCommand
}

const isSub = (type: number) =>
    type === CommandOptionType.SUB_COMMAND ||
    type === CommandOptionType.SUB_COMMAND_GROUP

/** The sub-command path the command was run with, the options it was given, and their definitions. */
export function ranOptions(data: MessageInteractionData): {
    path: string[]
    options: InteractionDataOption[]
    specs: CommandOption[]
} {
    const path: string[] = []
    let options = data.options ?? []
    let specs = data.application_command?.options ?? []
    for (
        let first = options[0];
        first && isSub(first.type);
        first = options[0]
    ) {
        path.push(first.name)
        specs = specs.find(spec => spec.name === first?.name)?.options ?? []
        options = first.options ?? []
    }
    return { path, options, specs }
}

/** Whether a role id names a role of the channel's guild (a MENTIONABLE option's value is a user or a role). */
function isRole(session: Session, channelId: string, id: string): boolean {
    const guildId = session.get(channelsStore).getState().channels[
        channelId
    ]?.guild_id
    return (
        !!guildId &&
        !!session.get(guildsStore).getState().guilds[guildId]?.roles[id]
    )
}

/** getCommandCopyText: `/name option:value`, with people, channels and roles as mentions. */
export function commandCopyText(
    session: Session,
    channelId: string,
    data: MessageInteractionData,
): string {
    const { path, options } = ranOptions(data)
    const values = options.flatMap(option => {
        const value = String(option.value ?? '')
        switch (option.type) {
            case CommandOptionType.USER:
                return [`${option.name}:<@${value}>`]
            case CommandOptionType.CHANNEL:
                return [`${option.name}:<#${value}>`]
            case CommandOptionType.ROLE:
                return [`${option.name}:<@&${value}>`]
            case CommandOptionType.MENTIONABLE:
                return [
                    `${option.name}:${isRole(session, channelId, value) ? `<@&${value}>` : `<@${value}>`}`,
                ]
            case CommandOptionType.ATTACHMENT:
                return []
            default:
                return [`${option.name}:${value}`]
        }
    })
    return [`/${[data.name, ...path].join(' ')}`, ...values].join(' ')
}

/** An option's value as the pills show it: picked when it names something, typed otherwise. */
function draftOf(
    session: Session,
    channelId: string,
    option: InteractionDataOption,
    spec: CommandOption | undefined,
): OptionDraft | undefined {
    const value = option.value
    if (value === undefined) return undefined
    const id = String(value)
    const picked = (pick: PickedValue): OptionDraft => ({
        text: '',
        picked: pick,
    })
    const choice = spec?.choices?.find(other => other.value === value)
    if (choice)
        return picked({
            kind: 'choice',
            name: choice.name,
            value: choice.value,
        })
    const guildId = session.get(channelsStore).getState().channels[
        channelId
    ]?.guild_id
    const role = guildId
        ? session.get(guildsStore).getState().guilds[guildId]?.roles[id]
        : undefined
    const user = session.get(usersStore).getState().users[id]
    switch (option.type) {
        case CommandOptionType.BOOLEAN: {
            const bool = BOOLEAN_CHOICES.find(
                other => other.value === String(value),
            )
            return bool && picked({ kind: 'choice', ...bool })
        }
        case CommandOptionType.USER:
        case CommandOptionType.MENTIONABLE:
            if (role)
                return picked({
                    kind: 'role',
                    id,
                    name: role.name ?? '',
                    color: role.color,
                })
            return user
                ? picked({
                      kind: 'user',
                      id,
                      name: sessionNameOf(session, guildId)(
                          user,
                          guildId
                              ? session.get(membersStore).getState().members[
                                    guildId
                                ]?.[id]?.nick
                              : undefined,
                      ),
                  })
                : { text: id }
        case CommandOptionType.ROLE:
            return role
                ? picked({
                      kind: 'role',
                      id,
                      name: role.name ?? '',
                      color: role.color,
                  })
                : { text: id }
        case CommandOptionType.CHANNEL: {
            const channel = session.get(channelsStore).getState().channels[id]
            return channel?.name
                ? picked({ kind: 'channel', id, name: channel.name })
                : { text: id }
        }
        case CommandOptionType.ATTACHMENT:
            return undefined
        default:
            return { text: id }
    }
}

/**
 * Open Command: the command again in the channel's composer, with the options it was run with. The reference opens
 * the app launcher on it. Without a composer on screen, the toast says where it went.
 */
export async function openCommandAgain(
    session: Session,
    channelId: string,
    data: MessageInteractionData,
    inChat: boolean,
): Promise<void> {
    const { path, options, specs } = ranOptions(data)
    const commands = await fetchChannelCommands(session, channelId)
    const command = commands.find(
        other =>
            other.id === data.id && other.path.join(' ') === path.join(' '),
    )
    if (!command) return toast(t('commands.unavailable'))
    const values: Record<string, OptionDraft> = {}
    for (const option of options) {
        const spec = specs.find(other => other.name === option.name)
        const value = draftOf(session, channelId, option, spec)
        if (value) values[option.name] = value
    }
    startCommand(session, channelId, command, values)
    if (!inChat) toast(t('commands.inserted'))
}
