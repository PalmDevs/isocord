import { CommandOptionType } from '../../../../core/discord/commands'
import {
    canStartPublicThread,
    Permission,
} from '../../../../core/discord/permissions'
import { RolePermission } from '../../../../core/discord/roles'
import { t } from '../../../../i18n'
import { isPrivate } from '../../../../stores/channels/channels'
import {
    banMember,
    kickMember,
    timeoutMember,
} from '../../../../stores/moderation'
import { can, channelPermissions } from '../../../../stores/permissions'
import { saveGuildProfile } from '../../../../stores/profileEdits'
import { openDmChannel } from '../../../../stores/relationships'
import { usersStore } from '../../../../stores/users'
import { createThread } from '../../../threads/create'
import { send } from '../outbox/outbox'
import { toast } from '../toast'
import type { Session } from '../../../../core/session'
import type { MessageKey } from '../../../../i18n'
import type { Channel } from '../../../../stores/channels/channels'
import type { CommandOption } from '../../../../stores/commandIndex'

/** BuiltInSectionId.BUILT_IN: the application id of the client's own commands. */
export const BUILT_IN_APPLICATION_ID = '-1'

/** DISPLAY_NAME_MAX_LENGTH and MAX_CHANNEL_NAME_LENGTH of the reference. */
const NICK_MAX_LENGTH = 32
const CHANNEL_NAME_MAX_LENGTH = 100

const HOUR_SECONDS = 3600
const DAY_SECONDS = 24 * HOUR_SECONDS

/** GuildDisableCommunicationConstants.DisableCommunicationDuration, in seconds, with getFriendlyDurationString. */
const TIMEOUT_CHOICES: Array<{ key: MessageKey; value: number }> = [
    { key: 'commands.duration.seconds60', value: 60 },
    { key: 'commands.duration.minutes5', value: 5 * 60 },
    { key: 'commands.duration.minutes10', value: 10 * 60 },
    { key: 'commands.duration.hour1', value: HOUR_SECONDS },
    { key: 'commands.duration.day1', value: DAY_SECONDS },
    { key: 'commands.duration.week1', value: 7 * DAY_SECONDS },
]

/** The ban command's `delete_messages` choices, in seconds. */
const DELETE_MESSAGE_CHOICES: Array<{ key: MessageKey; value: number }> = [
    { key: 'commands.ban.deleteNone', value: 0 },
    { key: 'commands.ban.deleteHour', value: HOUR_SECONDS },
    { key: 'commands.ban.delete6Hours', value: 6 * HOUR_SECONDS },
    { key: 'commands.ban.delete12Hours', value: 12 * HOUR_SECONDS },
    { key: 'commands.ban.delete24Hours', value: DAY_SECONDS },
    { key: 'commands.ban.delete3Days', value: 3 * DAY_SECONDS },
    { key: 'commands.ban.delete7Days', value: 7 * DAY_SECONDS },
]

export type OptionValues = Record<string, string | number | boolean>

export interface BuiltinContext {
    session: Session
    channel: Channel
    /** Sends text as the user's message in the chat, with the chat's reply. Returns false when it was refused. */
    sendText: (content: string, tts?: boolean) => boolean
}

export interface BuiltinCommand {
    id: string
    name: string
    description: string
    options: CommandOption[]
    /** BUILT_IN_TEXT: the command only writes the user's message, so slowmode holds it like one. */
    text: boolean
    /** Whether the command is offered in the channel. */
    predicate?: (session: Session, channel: Channel) => boolean
    execute: (values: OptionValues, context: BuiltinContext) => unknown
}

const message = (
    key: MessageKey,
    required: boolean,
    max?: number,
): CommandOption => ({
    type: CommandOptionType.STRING,
    name: 'message',
    description: t(key),
    required,
    max_length: max,
})

const textOf = (values: OptionValues, name: string): string =>
    String(values[name] ?? '')

/** UserUtils.getUserTag: the username, or the id of a user not loaded. */
function userTag(session: Session, userId: string): string {
    return session.get(usersStore).getState().users[userId]?.username ?? userId
}

/** A built-in that appends `suffix` to the message, as /shrug, /tableflip and /unflip do. */
function appender(
    id: string,
    name: string,
    description: MessageKey,
    suffix: string,
): BuiltinCommand {
    return {
        id,
        name,
        description: t(description),
        options: [message('commands.yourMessage', false)],
        text: true,
        execute: (values, { sendText }) =>
            sendText(`${textOf(values, 'message')} ${suffix}`.trim()),
    }
}

/**
 * Runs a moderator action, toasting `done` or `failed` (sendBotMessage in the reference, a local Clyde message).
 * Without `permission`, toasts `denied` instead.
 */
async function moderate(
    allowed: boolean,
    action: () => Promise<unknown>,
    messages: { done: string; failed: MessageKey; denied: MessageKey },
): Promise<void> {
    if (!allowed) return toast(t(messages.denied))
    try {
        await action()
        toast(messages.done)
    } catch {
        toast(t(messages.failed))
    }
}

function moderationCommands(): BuiltinCommand[] {
    const user = (description: MessageKey): CommandOption => ({
        type: CommandOptionType.USER,
        name: 'user',
        description: t(description),
        required: true,
    })
    const reason = (description: MessageKey): CommandOption => ({
        type: CommandOptionType.STRING,
        name: 'reason',
        description: t(description),
        required: false,
    })
    const guildCan =
        (permission: bigint) => (session: Session, channel: Channel) =>
            !!channel.guild_id && can(session, channel.id, permission)
    return [
        {
            id: '-11',
            name: 'kick',
            description: t('commands.kick.description'),
            options: [
                user('commands.kick.user'),
                reason('commands.kick.reason'),
            ],
            text: false,
            predicate: guildCan(Permission.KICK_MEMBERS),
            execute: (values, { session, channel }) => {
                const userId = textOf(values, 'user')
                return moderate(
                    can(session, channel.id, Permission.KICK_MEMBERS),
                    () =>
                        kickMember(
                            session,
                            channel.guild_id ?? '',
                            userId,
                            textOf(values, 'reason'),
                        ),
                    {
                        done: t('commands.kick.done', {
                            user: userTag(session, userId),
                        }),
                        failed: 'commands.kick.failed',
                        denied: 'commands.kick.denied',
                    },
                )
            },
        },
        {
            id: '-12',
            name: 'ban',
            description: t('commands.ban.description'),
            options: [
                user('commands.ban.user'),
                {
                    type: CommandOptionType.INTEGER,
                    name: 'delete_messages',
                    description: t('commands.ban.deleteMessages'),
                    required: true,
                    choices: DELETE_MESSAGE_CHOICES.map(({ key, value }) => ({
                        name: t(key),
                        value,
                    })),
                },
                reason('commands.ban.reason'),
            ],
            text: false,
            predicate: guildCan(Permission.BAN_MEMBERS),
            execute: (values, { session, channel }) => {
                const userId = textOf(values, 'user')
                return moderate(
                    can(session, channel.id, Permission.BAN_MEMBERS),
                    () =>
                        banMember(
                            session,
                            channel.guild_id ?? '',
                            userId,
                            Number(values.delete_messages ?? 0),
                            textOf(values, 'reason'),
                        ),
                    {
                        done: t('commands.ban.done', {
                            user: userTag(session, userId),
                        }),
                        failed: 'commands.ban.failed',
                        denied: 'commands.ban.denied',
                    },
                )
            },
        },
        {
            id: '-13',
            name: 'timeout',
            description: t('commands.timeout.description'),
            options: [
                user('commands.timeout.user'),
                {
                    type: CommandOptionType.INTEGER,
                    name: 'duration',
                    description: t('commands.timeout.duration'),
                    required: true,
                    choices: TIMEOUT_CHOICES.map(({ key, value }) => ({
                        name: t(key),
                        value,
                    })),
                },
                reason('commands.timeout.reason'),
            ],
            text: false,
            predicate: guildCan(Permission.MODERATE_MEMBERS),
            execute: (values, { session, channel }) => {
                const userId = textOf(values, 'user')
                const seconds = Number(values.duration ?? 0)
                return moderate(
                    can(session, channel.id, Permission.MODERATE_MEMBERS),
                    () =>
                        timeoutMember(
                            session,
                            channel.guild_id ?? '',
                            userId,
                            new Date(Date.now() + seconds * 1000).toISOString(),
                        ),
                    {
                        done: t('commands.timeout.done', {
                            user: userTag(session, userId),
                            duration: seconds,
                        }),
                        failed: 'commands.timeout.failed',
                        denied: 'commands.timeout.denied',
                    },
                )
            },
        },
    ]
}

/** ChangeNicknameActionCreators.changeNickname, with its bot messages as toasts. */
async function changeNickname(session: Session, guildId: string, nick: string) {
    try {
        await saveGuildProfile(session, guildId, { name: nick })
        toast(
            nick
                ? t('commands.nick.changed', { nick })
                : t('commands.nick.reset'),
        )
    } catch {
        toast(t('commands.nick.failed'))
    }
}

/** The thread command: a public thread named `name`, with `message` as its first message. */
async function startThread(
    session: Session,
    channel: Channel,
    values: OptionValues,
) {
    const thread = await createThread(session, channel, {
        name: textOf(values, 'name'),
    })
    if (typeof thread === 'string') return toast(t('commands.thread.failed'))
    send(session, thread.id, {
        content: textOf(values, 'message'),
        silent: false,
    })
}

/** The msg command: opens the DM with the user and sends the message there. */
async function messageUser(session: Session, values: OptionValues) {
    try {
        const dmId = await openDmChannel(session, textOf(values, 'user'))
        send(session, dmId, {
            content: textOf(values, 'message'),
            silent: false,
        })
    } catch {
        toast(t('commands.msg.failed'))
    }
}

/**
 * ApplicationCommandBuiltIns.BUILT_IN_COMMANDS without the dice roll, which is behind an experiment. Built on each
 * call, so the descriptions follow the language. `messageMax` is the user's message length limit, which the thread
 * and msg commands' messages keep to (getMaxMessageLength).
 */
export function builtinCommands(messageMax: number): BuiltinCommand[] {
    return [
        appender('-1', 'shrug', 'commands.shrug', '¯\\\\_(ツ)_/¯'),
        appender('-2', 'tableflip', 'commands.tableflip', '(╯°□°)╯︵ ┻━┻'),
        appender('-3', 'unflip', 'commands.unflip', '┬─┬ノ( º _ ºノ)'),
        {
            id: '-4',
            name: 'tts',
            description: t('commands.tts'),
            options: [message('commands.yourMessage', true)],
            text: true,
            predicate: (session, channel) =>
                !isPrivate(channel) &&
                can(session, channel.id, RolePermission.SEND_TTS_MESSAGES),
            execute: (values, { sendText }) =>
                sendText(textOf(values, 'message'), true),
        },
        {
            id: '-5',
            name: 'me',
            description: t('commands.me'),
            options: [message('commands.yourMessage', true)],
            text: true,
            execute: (values, { sendText }) =>
                sendText(`_${textOf(values, 'message')}_`),
        },
        {
            id: '-6',
            name: 'spoiler',
            description: t('commands.spoiler'),
            options: [message('commands.yourMessage', true)],
            text: true,
            execute: (values, { sendText }) =>
                sendText(`||${textOf(values, 'message')}||`.trim()),
        },
        {
            id: '-7',
            name: 'nick',
            description: t('commands.nick.description'),
            options: [
                {
                    type: CommandOptionType.STRING,
                    name: 'new_nick',
                    description: t('commands.nick.option'),
                    max_length: NICK_MAX_LENGTH,
                },
            ],
            text: false,
            predicate: (session, channel) =>
                !isPrivate(channel) &&
                (can(session, channel.id, Permission.CHANGE_NICKNAME) ||
                    can(session, channel.id, Permission.MANAGE_NICKNAMES)),
            execute: (values, { session, channel }) =>
                changeNickname(
                    session,
                    channel.guild_id ?? '',
                    textOf(values, 'new_nick'),
                ),
        },
        {
            id: '-10',
            name: 'thread',
            description: t('commands.thread.description'),
            options: [
                {
                    type: CommandOptionType.STRING,
                    name: 'name',
                    description: t('commands.thread.name'),
                    required: true,
                    max_length: CHANNEL_NAME_MAX_LENGTH,
                },
                message('commands.thread.message', true, messageMax),
            ],
            text: false,
            predicate: (session, channel) =>
                canStartPublicThread(
                    channel,
                    channelPermissions(session, channel.id),
                ),
            execute: (values, { session, channel }) =>
                startThread(session, channel, values),
        },
        ...moderationCommands(),
        {
            id: '-14',
            name: 'msg',
            description: t('commands.msg.description'),
            options: [
                {
                    type: CommandOptionType.USER,
                    name: 'user',
                    description: t('commands.msg.user'),
                    required: true,
                },
                message('commands.msg.message', true, messageMax),
            ],
            text: false,
            execute: (values, { session }) => messageUser(session, values),
        },
    ]
}
