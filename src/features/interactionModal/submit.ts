import { Endpoint } from '../../core/api/paths'
import { ApiError, HTTP_TOO_MANY_REQUESTS } from '../../core/api/rest'
import { ComponentType, InteractionType } from '../../core/discord/components'
import { logger } from '../../core/log'
import { SECOND } from '../../core/time'
import { channelsStore } from '../../stores/channels/channels'
import { createNonce } from '../chat/composer/outbox/outbox'
import { uploadAll, uploadsStore } from '../upload'
import { submittedComponents } from './fields'
import type { Session } from '../../core/session'
import type { MessageAttachment } from '../upload'
import type { Field, FieldValues } from './fields'
import type { InteractionModal } from './modal'

const log = logger('Modals')

/** InteractionModalStore's INTERACTION_QUEUE timer: a submission the gateway has not answered by then failed. */
const SUBMIT_TIMEOUT_MS = 10 * SECOND

/** The upload list of a file upload's files (DraftType.InteractionModal, by modal and component). */
export const modalFileKey = (modal: InteractionModal, fieldId: string) =>
    `modal.${modal.id}.${fieldId}`

/** getUploadsForModal and stageAttachmentFiles: each file upload's files, uploaded, and their indexes among them. */
async function uploadModalFiles(
    session: Session,
    modal: InteractionModal,
    fields: Field[],
): Promise<{
    attachments: MessageAttachment[]
    indexes: Record<string, number[]>
}> {
    const attachments: MessageAttachment[] = []
    const indexes: Record<string, number[]> = {}
    for (const { id, component } of fields) {
        if (component.type !== ComponentType.FILE_UPLOAD) continue
        const key = modalFileKey(modal, id)
        if (!session.get(uploadsStore).getState().channels[key]?.length)
            continue
        const files = await uploadAll(session, key, modal.channel_id)
        indexes[id] = files.map(file => {
            attachments.push({ ...file, id: String(attachments.length) })
            return attachments.length - 1
        })
    }
    return { attachments, indexes }
}

/** Waits for the gateway's answer to the submission: INTERACTION_SUCCESS, or a failure or no answer in time. */
function gatewayAnswer(
    session: Session,
    nonce: string,
): { answer: Promise<boolean>; settled: () => boolean } {
    const { dispatch } = session.gateway
    let done = false
    const answer = new Promise<boolean>(resolve => {
        const finish = (succeeded: boolean) => {
            if (done) return
            done = true
            offSuccess()
            offFailure()
            clearTimeout(timer)
            resolve(succeeded)
        }
        const offSuccess = dispatch.on('INTERACTION_SUCCESS', event => {
            if (event.nonce === nonce) finish(true)
        })
        const offFailure = dispatch.on('INTERACTION_FAILURE', event => {
            if (event.nonce === nonce) finish(false)
        })
        const timer = setTimeout(() => finish(false), SUBMIT_TIMEOUT_MS)
    })
    return { answer, settled: () => done }
}

/**
 * submitModal: uploads the modal's files, then POST /interactions MODAL_SUBMIT. Resolves true once the application
 * took it (INTERACTION_SUCCESS), false when it failed, was refused or went unanswered.
 */
export async function submitModal(
    session: Session,
    modal: InteractionModal,
    fields: Field[],
    values: FieldValues,
): Promise<boolean> {
    const sessionId = session.gateway.currentSessionId
    if (!sessionId) return false
    let files: Awaited<ReturnType<typeof uploadModalFiles>>
    try {
        files = await uploadModalFiles(session, modal, fields)
    } catch (error) {
        log.warn(`Modal files failed to upload: ${String(error)}`)
        return false
    }
    const nonce = createNonce()
    const { answer, settled } = gatewayAnswer(session, nonce)
    const body = {
        type: InteractionType.MODAL_SUBMIT,
        application_id: modal.application.id,
        channel_id: modal.channel_id,
        guild_id: session.get(channelsStore).getState().channels[
            modal.channel_id
        ]?.guild_id,
        data: {
            id: modal.id,
            custom_id: modal.custom_id,
            components: submittedComponents(
                modal.components,
                values,
                files.indexes,
            ),
            ...(files.attachments.length > 0 && {
                attachments: files.attachments,
            }),
        },
        session_id: sessionId,
        nonce,
    }
    // A rate limit sends it again once it lifts, while the answer is still awaited.
    const send = async (): Promise<boolean> => {
        try {
            await session.rest.post(Endpoint.interactions, { body })
            return answer
        } catch (error) {
            if (
                error instanceof ApiError &&
                error.status === HTTP_TOO_MANY_REQUESTS &&
                error.retryAfter !== null &&
                !settled()
            ) {
                await new Promise(resolve =>
                    setTimeout(resolve, error.retryAfter! * SECOND),
                )
                return settled() ? answer : send()
            }
            log.warn(`Modal submission failed: ${String(error)}`)
            return false
        }
    }
    return send()
}
