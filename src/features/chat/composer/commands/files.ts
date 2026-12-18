import { useSessionStore } from '../../../../core/react'
import { channelsStore } from '../../../../stores/channels/channels'
import { guildsStore } from '../../../../stores/guilds'
import { usersStore } from '../../../../stores/users'
import {
    addAttachments,
    clearAttachments,
    maxUploadSize,
    pickFiles,
    uploadsStore,
} from '../../../upload'
import { commandFileKey } from './commandStore'
import type { Session } from '../../../../core/session'
import type { PendingAttachment } from '../../../upload'

/** The upload limit of a file sent in the channel, as the uploader works it out for the composer's files. */
export function maxFileSize(session: Session, channelId: string): number {
    const channel = session.get(channelsStore).getState().channels[channelId]
    const guild = channel?.guild_id
        ? session.get(guildsStore).getState().guilds[channel.guild_id]
        : undefined
    return maxUploadSize({
        premiumType: session.get(usersStore).getState().users[session.userId]
            ?.premium_type,
        guildFeatures: guild?.features,
    })
}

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
        maxFileSize: maxFileSize(session, channelId),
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
