import { useSessionStore } from '../../../../core/react'
import {
    addAttachments,
    channelMaxFileSize,
    clearAttachments,
    pickFiles,
    uploadsStore,
} from '../../../upload'
import { commandFileKey } from './commandStore'
import type { Session } from '../../../../core/session'
import type { PendingAttachment } from '../../../upload'

/**
 * Picks the file of an attachment option, in place of any picked before. It uploads once the command is sent
 * (executeCommand's stageAttachments).
 */
export async function pickCommandFile(
    session: Session,
    channelId: string,
    optionName: string,
): Promise<void> {
    const [file] = await pickFiles({ multiple: false })
    if (!file) return
    const key = commandFileKey(channelId, optionName)
    clearAttachments(session, key)
    addAttachments(session, key, [file], {
        maxFileSize: channelMaxFileSize(session, channelId),
        defer: true,
    })
}

/** Whether a file is picked for an attachment option. */
export const hasCommandFile = (
    session: Session,
    channelId: string,
    optionName: string,
): boolean =>
    (session.get(uploadsStore).getState().channels[
        commandFileKey(channelId, optionName)
    ]?.length ?? 0) > 0

/** Takes the file off an attachment option. */
export const removeCommandFile = (
    session: Session,
    channelId: string,
    optionName: string,
): void => clearAttachments(session, commandFileKey(channelId, optionName))

/** The file picked for an attachment option. */
export const useCommandFile = (
    channelId: string,
    optionName: string,
): PendingAttachment | undefined =>
    useSessionStore(
        uploadsStore,
        state => state.channels[commandFileKey(channelId, optionName)]?.[0],
    )
