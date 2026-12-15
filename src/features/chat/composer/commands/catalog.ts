import { useEffect } from 'react'
import {
    CommandOptionType,
    CommandType,
} from '../../../../core/discord/commands'
import { maxMessageLength } from '../../../../core/discord/messages'
import { useSession, useSessionStore } from '../../../../core/react'
import {
    channelsStore,
    isPrivate,
    isThread,
} from '../../../../stores/channels/channels'
import {
    commandIndexStore,
    ensureCommandIndex,
    indexKey,
} from '../../../../stores/commandIndex'
import { guildsStore } from '../../../../stores/guilds'
import { channelPermissions } from '../../../../stores/permissions'
import { usersStore } from '../../../../stores/users'
import { hasAccess } from './access'
import { BUILT_IN_APPLICATION_ID, builtinCommands } from './builtins'
import type { Session } from '../../../../core/session'
import type { Channel } from '../../../../stores/channels/channels'
import type {
    CommandIndex,
    CommandOption,
    IndexApplication,
    IndexCommand,
    IndexEntry,
    IndexTarget,
} from '../../../../stores/commandIndex'
import type { AccessContext, Installs } from './access'
import type { BuiltinCommand } from './builtins'

/** A command as the composer offers it: a slash command, or one of its sub-commands. */
export interface Command {
    /** Unique among the channel's commands: the id, and the sub-command's path. */
    key: string
    /** The root command's id. */
    id: string
    applicationId: string
    /** What is typed after the slash, sub-commands included: `config set`. */
    name: string
    description: string
    /** The options of the command or sub-command: never sub-commands themselves. */
    options: CommandOption[]
    /** The names of the sub-command group and sub-command, outermost first. */
    path: string[]
    /** The command the interaction runs. Undefined for a built-in. */
    root?: IndexCommand
    /** The application, for its name and icon in the list. Undefined for a built-in. */
    application?: IndexApplication
    builtin?: BuiltinCommand
}

/** The most commands the autocomplete lists. */
const MAX_COMMAND_RESULTS = 50

const isSub = (option: CommandOption) =>
    option.type === CommandOptionType.SUB_COMMAND ||
    option.type === CommandOptionType.SUB_COMMAND_GROUP

/** ApplicationCommandUtils.buildSubCommands: the command, or one entry per sub-command, groups first. */
function flatten(
    root: IndexCommand,
    application: IndexApplication | undefined,
    node: { options?: CommandOption[]; description: string },
    path: string[],
): Command[] {
    const options = node.options ?? []
    if (!options.some(isSub))
        return [
            {
                key: [root.id, ...path].join(' '),
                id: root.id,
                applicationId: root.application_id,
                name: [root.name, ...path].join(' '),
                description: node.description,
                options,
                path,
                root,
                application,
            },
        ]
    const groups = options.filter(
        option => option.type === CommandOptionType.SUB_COMMAND_GROUP,
    )
    const subs = options.filter(
        option => option.type === CommandOptionType.SUB_COMMAND,
    )
    return [...groups, ...subs].flatMap(option =>
        flatten(root, application, option, [...path, option.name]),
    )
}

/** The index targets of a channel: its guild's or its own, and the user's apps. */
export function indexTargets(channel: Channel): IndexTarget[] {
    return [
        channel.guild_id
            ? { type: 'guild', guildId: channel.guild_id }
            : { type: 'channel', channelId: channel.id },
        { type: 'user' },
    ]
}

/** The commands of the indexes, each once, with how its application is installed. */
function indexCommands(
    context: CommandIndex | undefined,
    user: CommandIndex | undefined,
) {
    const found = new Map<
        string,
        { command: IndexCommand; installs: Installs }
    >()
    const applications = new Map<string, IndexApplication>()
    for (const app of [
        ...(context?.applications ?? []),
        ...(user?.applications ?? []),
    ])
        if (!applications.has(app.id)) applications.set(app.id, app)
    const add = (index: CommandIndex | undefined, guild: boolean) => {
        for (const command of index?.application_commands ?? []) {
            const held = found.get(command.id)
            const installs = held?.installs ?? {
                guild: false,
                user: false,
                application: applications.get(command.application_id),
            }
            if (guild) installs.guild = true
            else installs.user = true
            found.set(command.id, {
                command: held?.command ?? command,
                installs,
            })
        }
    }
    add(context, true)
    add(user, false)
    return [...found.values()]
}

const indexOf = (entry: IndexEntry | undefined) =>
    entry?.status === 'ready' ? entry.index : undefined

/** The built-in slash commands the channel allows. */
function channelBuiltins(session: Session, channel: Channel): Command[] {
    const premium = session.get(usersStore).getState().users[
        session.userId
    ]?.premium_type
    return builtinCommands(maxMessageLength(premium))
        .filter(
            builtin =>
                !builtin.predicate || builtin.predicate(session, channel),
        )
        .map<Command>(builtin => ({
            key: builtin.id,
            id: builtin.id,
            applicationId: BUILT_IN_APPLICATION_ID,
            name: builtin.name,
            description: builtin.description,
            options: builtin.options,
            path: [],
            builtin,
        }))
}

/**
 * queryIndex: the applications' commands of `type` the user may run in the channel, after the built-ins for slash
 * commands. User and message commands have no options to flatten.
 */
export function channelCommands(
    session: Session,
    channel: Channel,
    contextEntry: IndexEntry | undefined,
    userEntry: IndexEntry | undefined,
    roleIds: string[],
    type: number = CommandType.CHAT,
): Command[] {
    const access: AccessContext = {
        channel,
        permissions: channel.guild_id
            ? channelPermissions(session, channel.id)
            : 0n,
        roleIds,
        nsfw: !!(
            isThread(channel) && channel.parent_id
                ? session.get(channelsStore).getState().channels[
                      channel.parent_id
                  ]
                : channel
        )?.nsfw,
    }
    const apps = indexCommands(indexOf(contextEntry), indexOf(userEntry))
        .filter(({ command, installs }) =>
            hasAccess(command, access, installs, type),
        )
        .flatMap(({ command, installs }) =>
            flatten(command, installs.application, command, []),
        )
    return type === CommandType.CHAT
        ? [...channelBuiltins(session, channel), ...apps]
        : apps
}

/** Lower is better: exact, prefix, anywhere; -1 when the name does not hold the query. */
function rank(name: string, query: string): number {
    if (name === query) return 0
    if (name.startsWith(query)) return 1
    return name.includes(query) ? 2 : -1
}

/** The commands whose name holds `query` (typed after the slash), closest first, then by name. */
export function queryCommands(commands: Command[], query: string): Command[] {
    const lowered = query.toLowerCase()
    return (
        commands
            // User and message command names are not lowercase, unlike a slash command's.
            .map(command => ({
                command,
                rank: rank(command.name.toLowerCase(), lowered),
            }))
            .filter(entry => entry.rank >= 0)
            .sort(
                (a, b) =>
                    a.rank - b.rank ||
                    a.command.name.localeCompare(b.command.name),
            )
            .slice(0, MAX_COMMAND_RESULTS)
            .map(entry => entry.command)
    )
}

/** Whether the channel's application commands are still being fetched. */
export const isLoading = (entries: Array<IndexEntry | undefined>) =>
    entries.some(entry => !entry || entry.status === 'loading')

/**
 * The commands of the chat. Fetches its indexes while `wanted` (a slash is being typed or a command is active), as
 * the reference does once the command list opens.
 */
export function useChannelCommands(
    channelId: string,
    wanted: boolean,
): { commands: Command[]; loading: boolean } {
    const session = useSession()
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[channelId],
    )
    const guildId = channel?.guild_id
    // A private channel has no roles.
    const roleIds = useSessionStore(guildsStore, state =>
        guildId ? state.guilds[guildId]?.myRoles : undefined,
    )
    const targets = channel ? indexTargets(channel) : []
    const contextKey = targets[0] ? indexKey(targets[0]) : ''
    const contextEntry = useSessionStore(
        commandIndexStore,
        state => state.indexes[contextKey],
    )
    const userEntry = useSessionStore(
        commandIndexStore,
        state => state.indexes[indexKey({ type: 'user' })],
    )
    // biome-ignore lint/correctness/useExhaustiveDependencies: the channel's key stands for its targets
    useEffect(() => {
        if (!wanted || !channel) return
        for (const target of indexTargets(channel))
            void ensureCommandIndex(session, target)
    }, [session, wanted, contextKey])
    if (!channel) return { commands: [], loading: false }
    return {
        commands: channelCommands(
            session,
            channel,
            contextEntry,
            userEntry,
            isPrivate(channel) ? [] : (roleIds ?? []),
        ),
        loading: isLoading([contextEntry, userEntry]),
    }
}

/** The channel's commands of `type` once its indexes are fetched (useChannelCommands outside React). */
export async function fetchChannelCommands(
    session: Session,
    channelId: string,
    type: number = CommandType.CHAT,
): Promise<Command[]> {
    const channel = session.get(channelsStore).getState().channels[channelId]
    if (!channel) return []
    const targets = indexTargets(channel)
    await Promise.all(
        targets.map(target => ensureCommandIndex(session, target)),
    )
    const { indexes } = session.get(commandIndexStore).getState()
    const [context, user] = targets.map(target => indexes[indexKey(target)])
    const roleIds = channel.guild_id
        ? (session.get(guildsStore).getState().guilds[channel.guild_id]
              ?.myRoles ?? [])
        : []
    return channelCommands(session, channel, context, user, roleIds, type)
}
