import { useEffect, useState } from 'react'
import { StyleSheet } from 'react-native-unistyles'
import { Endpoint } from '../../../core/api/paths'
import { CommandOptionType, CommandType } from '../../../core/discord/commands'
import { useSession, useSessionStore } from '../../../core/react'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { Card } from '../../../design/components/layout/Card'
import { ActionSheet } from '../../../design/components/sheets/Sheet'
import {
    hideActionSheet,
    openActionSheet,
} from '../../../design/components/sheets/sheetStore'
import { Text } from '../../../design/components/Text'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { membersStore } from '../../../stores/members'
import { findMessage, messagesStore } from '../../../stores/messages/messages'
import { usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { hexColor } from '../color'
import {
    commandCopyText,
    openCommandAgain,
    ranOptions,
} from '../composer/commands/executed'
import { openUserProfile } from '../headerActions'
import { copyWithToast } from '../longPress/linkActions'
import type { ReactNode } from 'react'
import type { Session } from '../../../core/session'
import type { CommandOption } from '../../../stores/commandIndex'
import type {
    InteractionDataOption,
    MessageInteractionData,
} from '../composer/commands/executed'
import type { InteractionMeta } from '../rows/interaction'

const SHEET_KEY = 'executed-command'
const APPLICATION_AVATAR_SIZE = 16

/**
 * The tapped "used /command" line (ExecutedCommandPopout): who ran which command of which application, with the
 * options it was given, and Copy Command and Open Command. `inChat`: the chat's composer is under the sheet.
 */
export function openExecutedCommand(
    channelId: string,
    messageId: string,
    inChat: boolean,
): void {
    openActionSheet(
        SHEET_KEY,
        <ExecutedCommandSheet
            channelId={channelId}
            messageId={messageId}
            inChat={inChat}
        />,
    )
}

/** fetchMessageInteractionData: the command and its options, asked for each time the sheet opens. */
function useInteractionData(channelId: string, messageId: string) {
    const session = useSession()
    const [data, setData] = useState<MessageInteractionData | null>()
    useEffect(() => {
        const abort = new AbortController()
        session.rest
            .get<MessageInteractionData>(
                Endpoint.messageInteractionData(channelId, messageId),
                { signal: abort.signal },
            )
            .then(setData)
            .catch(() => {
                if (!abort.signal.aborted) setData(null)
            })
        return () => abort.abort()
    }, [session, channelId, messageId])
    return data
}

function ExecutedCommandSheet({
    channelId,
    messageId,
    inChat,
}: {
    channelId: string
    messageId: string
    inChat: boolean
}) {
    const session = useSession()
    const data = useInteractionData(channelId, messageId)
    const message = useSessionStore(messagesStore, state =>
        findMessage(state, channelId, messageId),
    )
    return (
        <ActionSheet>
            {data === undefined ? (
                <ActivityIndicator size="large" style={styles.loading} />
            ) : data === null ? (
                <Text variant="body-md/medium" color="TEXT_MUTED">
                    {t('chat.components.failed')}
                </Text>
            ) : (
                <>
                    <Card style={styles.card}>
                        {/* Who ran it and the application come from the message, when it is still loaded. */}
                        {message && (
                            <Title
                                channelId={channelId}
                                data={data}
                                ranBy={
                                    (
                                        message as {
                                            interaction_metadata?: InteractionMeta
                                        }
                                    ).interaction_metadata?.user
                                }
                                application={message.author}
                                slash={data.type === CommandType.CHAT}
                            />
                        )}
                        <Text variant="body-md/medium">
                            <OptionsLine channelId={channelId} data={data} />
                        </Text>
                    </Card>
                    {/* Copy and Open are for slash commands: a user or message command has no text to type. */}
                    {data.type === CommandType.CHAT && (
                        <TableRowGroup title={t('commands.slashCommand')}>
                            {!data.options?.some(
                                option =>
                                    option.type ===
                                    CommandOptionType.ATTACHMENT,
                            ) && (
                                <TableRow
                                    label={t('chat.command.copy')}
                                    onPress={() => {
                                        hideActionSheet(SHEET_KEY)
                                        copyWithToast(
                                            commandCopyText(
                                                session,
                                                channelId,
                                                data,
                                            ),
                                            'chat.command.copied',
                                        )
                                    }}
                                />
                            )}
                            <TableRow
                                label={t('commands.openCommand')}
                                onPress={() => {
                                    hideActionSheet(SHEET_KEY)
                                    void openCommandAgain(
                                        session,
                                        channelId,
                                        data,
                                        inChat,
                                    )
                                }}
                            />
                        </TableRowGroup>
                    )}
                </>
            )}
        </ActionSheet>
    )
}

/** "{user} used {command} with {application}", the application with its avatar. */
function Title({
    channelId,
    data,
    ranBy,
    application,
    slash,
}: {
    channelId: string
    data: MessageInteractionData
    ranBy: InteractionMeta['user']
    application: { id: string; username: string; avatar: string | null }
    slash: boolean
}) {
    const user = useSessionStore(usersStore, state =>
        ranBy ? state.users[ranBy.id] : undefined,
    )
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.guild_id,
    )
    const nick = useSessionStore(membersStore, state =>
        guildId && ranBy ? state.members[guildId]?.[ranBy.id]?.nick : undefined,
    )
    const name = useNameOf(guildId)(user ?? ranBy, nick)
    const hooks: Record<string, ReactNode> = {
        user: (
            <Text
                variant="body-md/semibold"
                color="MOBILE_TEXT_HEADING_PRIMARY"
            >
                {name}
            </Text>
        ),
        command: (
            <Text
                variant="body-md/semibold"
                color="MOBILE_TEXT_HEADING_PRIMARY"
            >
                {slash ? `/${data.name}` : data.name}
            </Text>
        ),
        application: (
            <Text
                variant="body-md/semibold"
                color="MOBILE_TEXT_HEADING_PRIMARY"
            >
                <Avatar user={application} size={APPLICATION_AVATAR_SIZE} />{' '}
                {application.username}
            </Text>
        ),
    }
    // The template's placeholders, in order, between its text.
    const parts = t('commands.executed').split(/\{(\w+)\}/)
    return (
        <Text variant="body-md/semibold" color="MOBILE_TEXT_HEADING_PRIMARY">
            {parts.map((part, index) =>
                index % 2 === 1 ? <Text key={part}>{hooks[part]}</Text> : part,
            )}
        </Text>
    )
}

/** getCommandOptionComponents: `/name`, then each option's ` name: value`. */
function OptionsLine({
    channelId,
    data,
}: {
    channelId: string
    data: MessageInteractionData
}) {
    const { path, options, specs } = ranOptions(data)
    return (
        <>
            <Text>{`/${[data.name, ...path].join(' ')}`}</Text>
            {options.map(option => (
                <Text key={option.name}>
                    {` ${option.name}: `}
                    <OptionValue
                        channelId={channelId}
                        option={option}
                        spec={specs.find(spec => spec.name === option.name)}
                    />
                </Text>
            ))}
        </>
    )
}

/** An option's value: a mention for a person, channel or role, a choice's name, else the value as text. */
function OptionValue({
    channelId,
    option,
    spec,
}: {
    channelId: string
    option: InteractionDataOption
    spec: CommandOption | undefined
}) {
    const session = useSession()
    const id = String(option.value ?? '')
    const guildId = useSessionStore(
        channelsStore,
        state => state.channels[channelId]?.guild_id,
    )
    const role = useSessionStore(guildsStore, state =>
        guildId ? state.guilds[guildId]?.roles[id] : undefined,
    )
    const user = useSessionStore(usersStore, state => state.users[id])
    const channel = useSessionStore(channelsStore, state => state.channels[id])
    return valueContent(session, channelId, guildId, option, spec, {
        role,
        user,
        channel,
    })
}

function valueContent(
    session: Session,
    channelId: string,
    guildId: string | undefined,
    option: InteractionDataOption,
    spec: CommandOption | undefined,
    found: {
        role?: { name?: string; color?: number }
        user?: { id: string; username: string }
        channel?: { name?: string }
    },
): ReactNode {
    const mention = (text: string, onPress?: () => void, color?: number) => (
        <Text
            color="MENTION_FOREGROUND"
            onPress={onPress}
            style={[styles.mention, color ? { color: hexColor(color) } : null]}
        >
            {text}
        </Text>
    )
    const { role, user, channel } = found
    switch (option.type) {
        case CommandOptionType.USER:
        case CommandOptionType.MENTIONABLE:
            if (role && option.type === CommandOptionType.MENTIONABLE)
                return mention(`@${role.name ?? ''}`, undefined, role.color)
            return user
                ? mention(`@${user.username}`, () => {
                      hideActionSheet(SHEET_KEY)
                      openUserProfile(session, user.id, guildId, channelId)
                  })
                : null
        case CommandOptionType.CHANNEL:
            return channel ? mention(`#${channel.name ?? ''}`) : null
        case CommandOptionType.ROLE:
            return role
                ? mention(`@${role.name ?? ''}`, undefined, role.color)
                : null
        case CommandOptionType.ATTACHMENT:
            return t('commands.attachment')
        default: {
            const choice = spec?.choices?.find(
                other => other.value === option.value,
            )
            return (
                <Text color="MOBILE_TEXT_HEADING_PRIMARY">
                    {choice?.name ?? String(option.value ?? '')}
                </Text>
            )
        }
    }
}

const styles = StyleSheet.create(theme => ({
    loading: { marginVertical: theme.space.PX_24 },
    card: { gap: theme.space.PX_8, marginBottom: theme.space.PX_16 },
    mention: { backgroundColor: theme.colors.MENTION_BACKGROUND },
}))
