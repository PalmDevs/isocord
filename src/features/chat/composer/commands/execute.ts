import { Endpoint } from '../../../../core/api/paths'
import { CommandOptionType } from '../../../../core/discord/commands'
import { InteractionType } from '../../../../core/discord/components'
import { logger } from '../../../../core/log'
import { t } from '../../../../i18n'
import { channelsStore } from '../../../../stores/channels/channels'
import { recordUsage } from '../../../../stores/frecency'
import { uploadAll, uploadsStore } from '../../../upload'
import { createNonce, fitsLength, send } from '../outbox/outbox'
import { serializeMessage } from '../parsing/parse'
import { parseContext } from '../parsing/parseContext'
import { composerStore, setReply } from '../state/composerStore'
import { toast } from '../toast'
import {
    commandDraftStore,
    commandFileKey,
    endCommand,
    showProblems,
} from './commandStore'
import { interactionData, sentTextFor } from './payload'
import { failSentCommand, showSendingCommand } from './pendingCommand'
import { frecencyKey } from './sections'
import { apiValue, firstProblem } from './values'
import type { Session } from '../../../../core/session'
import type { MessageAttachment } from '../../../upload'
import type { OptionValues } from './builtins'
import type { Command } from './catalog'
import type { CommandDraft } from './commandStore'
import type { InteractionData } from './payload'

const log = logger('Commands')

/** Uploads each attachment option's file; returns their payloads and each option's index among them. */
async function uploadFiles(
    session: Session,
    channelId: string,
    draft: CommandDraft,
): Promise<{
    attachments: MessageAttachment[]
    indexes: Record<string, number>
}> {
    const attachments: MessageAttachment[] = []
    const indexes: Record<string, number> = {}
    for (const option of draft.command.options) {
        if (option.type !== CommandOptionType.ATTACHMENT) continue
        const key = commandFileKey(channelId, option.name)
        if (!session.get(uploadsStore).getState().channels[key]?.length)
            continue
        const [file] = await uploadAll(session, key, channelId)
        if (!file) continue
        indexes[option.name] = attachments.length
        attachments.push({ ...file, id: String(attachments.length) })
    }
    return { attachments, indexes }
}

/** executeCommand for an application's command: files first, then POST /interactions. */
async function sendInteraction(
    session: Session,
    channelId: string,
    draft: CommandDraft,
): Promise<void> {
    const sessionId = session.gateway.currentSessionId
    if (!sessionId) return toast(t('chat.components.failed'))
    let files: Awaited<ReturnType<typeof uploadFiles>>
    try {
        files = await uploadFiles(session, channelId, draft)
    } catch {
        // The files stay with the command for another try.
        return toast(t('composer.uploadFailed'))
    }
    const data = interactionData(draft, {
        fileIndexes: files.indexes,
        parse: sentTextFor(session, channelId),
    })
    if (!data) return
    data.attachments = files.attachments
    endCommand(session, channelId)
    await postCommand(session, channelId, draft.command, data)
}

/** handleCommand: POST /interactions for an APPLICATION_COMMAND, shown in the chat as it is sent. */
async function postCommand(
    session: Session,
    channelId: string,
    command: Command,
    data: InteractionData,
): Promise<void> {
    const sessionId = session.gateway.currentSessionId
    if (!sessionId) return toast(t('chat.components.failed'))
    const nonce = createNonce()
    const applicationId = command.applicationId
    showSendingCommand(session, channelId, command, nonce)
    try {
        await session.rest.post(Endpoint.interactions, {
            body: {
                type: InteractionType.APPLICATION_COMMAND,
                application_id: applicationId,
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
        log.warn(`Command failed: ${String(error)}`)
        failSentCommand(session, channelId, nonce, t('chat.components.failed'))
    }
}

/**
 * executeCommand with a `commandTargetId`: runs a user or message command (the Apps menus) on the user or message
 * `targetId`. Such a command has no options.
 */
export async function runContextCommand(
    session: Session,
    channelId: string,
    command: Command,
    targetId: string,
): Promise<void> {
    const root = command.root
    if (!root) return
    recordUsage(session, 'commands', frecencyKey(command))
    await postCommand(session, channelId, command, {
        version: root.version,
        id: root.id,
        guild_id: root.guild_id,
        name: root.name,
        type: root.type,
        options: [],
        application_command: root,
        attachments: [],
        target_id: targetId,
    })
}

/** Sends a built-in's text as the user's message, parsed as typed text is, with the chat's reply. */
function sendText(session: Session, channelId: string) {
    return (text: string, tts?: boolean) => {
        const { content, silent } = serializeMessage(
            text,
            parseContext(session, channelId),
        )
        if (!fitsLength(session, content)) return false
        const reply = session.get(composerStore).getState().replies[channelId]
        if (!send(session, channelId, { content, silent, reply, tts }))
            return false
        setReply(session, channelId, null)
        return true
    }
}

/**
 * Runs the command being filled in, once every option is: a built-in in the client, or an application's through an
 * interaction. The command clears once it has gone. Resolves false when there was none to run.
 */
export async function runCommand(
    session: Session,
    channelId: string,
): Promise<boolean> {
    const draft = session.get(commandDraftStore).getState().drafts[channelId]
    if (!draft) return false
    const files = session.get(uploadsStore).getState().channels
    const problem = firstProblem(
        draft,
        name => files[commandFileKey(channelId, name)]?.length ?? 0,
        sentTextFor(session, channelId),
    )
    if (problem) {
        showProblems(session, channelId, problem.name)
        return true
    }
    // APPLICATION_COMMAND_USED: the command's frecency.
    recordUsage(session, 'commands', frecencyKey(draft.command))
    await execute(session, channelId, draft)
    return true
}

async function execute(
    session: Session,
    channelId: string,
    draft: CommandDraft,
): Promise<void> {
    const { builtin } = draft.command
    if (!builtin) return sendInteraction(session, channelId, draft)
    const channel = session.get(channelsStore).getState().channels[channelId]
    if (!channel) return
    const values: OptionValues = {}
    for (const option of draft.command.options) {
        const value = apiValue(option, draft.values[option.name])
        if (value !== undefined) values[option.name] = value
    }
    const context = { session, channel, sendText: sendText(session, channelId) }
    if (!builtin.text) {
        endCommand(session, channelId)
        await builtin.execute(values, context)
        return
    }
    // A message refused (too long) keeps the command to fix.
    let sent = false
    await builtin.execute(values, {
        ...context,
        sendText: (content, tts) => {
            sent = context.sendText(content, tts)
            return sent
        },
    })
    if (sent) endCommand(session, channelId)
}
