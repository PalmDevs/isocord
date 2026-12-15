import { CommandType } from '../../../../core/discord/commands'
import { InteractionFailureReason } from '../../../../core/discord/components'
import { MessageType } from '../../../../core/discord/messages'
import { defineStore } from '../../../../core/session'
import { showAlert } from '../../../../design/components/modals/showAlert'
import { t } from '../../../../i18n'
import { channelsStore } from '../../../../stores/channels/channels'
import {
    addPendingMessage,
    failPendingMessage,
    removePendingMessage,
} from '../../../../stores/messages/messages'
import { jumpToPresent } from '../../../../stores/messages/messageWindows'
import { usersStore } from '../../../../stores/users'
import type { Session } from '../../../../core/session'
import type { Message } from '../../../../stores/readStates'
import type { Command } from './catalog'

declare module '../../../../core/gateway/events' {
    interface GatewayEvents {
        /** A command answered with a modal: no message comes for it. */
        INTERACTION_MODAL_CREATE: { nonce?: string; channel_id?: string }
    }
}

/**
 * How long after INTERACTION_SUCCESS a command's message may still come. Without one, it launched an Activity
 * (LAUNCH_ACTIVITY), the one answer to a command with no message or modal. Unverified: no event says so.
 */
const NO_MESSAGE_GRACE_MS = 2000

/** Tells the user a command launched an Activity, which Isocord does not run. */
function showUnsupportedActivity(): void {
    showAlert({
        key: 'unsupported-command',
        title: t('commands.unsupported'),
        content: t('commands.unsupportedActivity'),
        confirmText: t('common.ok'),
    })
}

/**
 * The channel of each command sent this session that the gateway has not settled yet. The response's MESSAGE_CREATE
 * replaces its pending message by nonce. INTERACTION_FAILURE turns it into the reason it failed.
 */
const sentCommandsStore = defineStore('sentCommands', session => {
    const channels = new Map<string, string>()
    const { dispatch } = session.gateway
    const settle = (nonce: string | undefined) => {
        if (nonce) channels.delete(nonce)
    }
    dispatch.on('MESSAGE_CREATE', message => settle(message.nonce?.toString()))
    dispatch.on('INTERACTION_SUCCESS', ({ nonce }) => {
        if (!nonce || !channels.has(nonce)) return
        setTimeout(() => {
            const channelId = channels.get(nonce)
            if (!channelId) return
            channels.delete(nonce)
            removePendingMessage(session, channelId, nonce)
            showUnsupportedActivity()
        }, NO_MESSAGE_GRACE_MS)
    })
    dispatch.on('INTERACTION_FAILURE', ({ nonce, reason_code }) => {
        const channelId = nonce && channels.get(nonce)
        if (!nonce || !channelId) return
        channels.delete(nonce)
        failSentCommand(
            session,
            channelId,
            nonce,
            reason_code === InteractionFailureReason.TIMEOUT
                ? t('commands.noResponse')
                : t('chat.components.failed'),
        )
    })
    dispatch.on('INTERACTION_MODAL_CREATE', ({ nonce }) => {
        const channelId = nonce && channels.get(nonce)
        if (!nonce || !channelId) return
        channels.delete(nonce)
        removePendingMessage(session, channelId, nonce)
    })
    return channels
})

/**
 * displayInteractionLifecycleInChat: the command's message as it is sent, from its application, with "Sending
 * command..." in it until the response replaces it.
 */
export function showSendingCommand(
    session: Session,
    channelId: string,
    command: Command,
    nonce: string,
): void {
    session.get(sentCommandsStore).set(nonce, channelId)
    const root = command.root
    const application = command.application
    const { users } = session.get(usersStore).getState()
    const me = users[session.userId]
    // getApplicationCommandsIconSource: the bot's avatar, as its messages show it, else the application's icon.
    const known = application?.bot_id ? users[application.bot_id] : undefined
    const bot = application?.bot ?? known
    const message: Message = {
        id: nonce,
        nonce,
        channel_id: channelId,
        guild_id: session.get(channelsStore).getState().channels[channelId]
            ?.guild_id,
        author: {
            id: bot?.id ?? command.applicationId,
            username: application?.name ?? '',
            avatar: bot?.avatar ?? null,
            bot: true,
        },
        content: '',
        timestamp: new Date().toISOString(),
        type:
            root?.type === CommandType.CHAT
                ? MessageType.CHAT_INPUT_COMMAND
                : MessageType.CONTEXT_MENU_COMMAND,
        flags: 0,
    }
    addPendingMessage(session, {
        ...message,
        interaction_metadata: {
            name: [root?.name ?? command.name, ...command.path].join(' '),
            user: me ?? { id: session.userId, username: '' },
        },
        applicationIcon:
            !bot?.avatar && application?.icon
                ? { id: application.id, icon: application.icon }
                : undefined,
    } as Message)
    // As a sent message does: its response arrives in the present, where this one has to be to be replaced.
    void jumpToPresent(session, channelId)
}

/** MESSAGE_SEND_FAILED for a command: its message shows why, to the user only. */
export function failSentCommand(
    session: Session,
    channelId: string,
    nonce: string,
    reason: string,
): void {
    session.get(sentCommandsStore).delete(nonce)
    failPendingMessage(session, channelId, nonce, reason)
}
