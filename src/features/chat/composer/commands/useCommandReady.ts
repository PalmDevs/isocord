import { useSession, useSessionStore } from '../../../../core/react'
import { uploadsStore } from '../../../upload'
import { commandDraftStore, commandFileKey } from './commandStore'
import { sentTextFor } from './payload'
import { isComplete, optionProblem } from './values'
import type { CommandDraft } from './commandStore'

/** Whether the channel's command can be sent: every required option is filled in, and every value is valid. */
export function useCommandReady(channelId: string): boolean {
    const session = useSession()
    const draft = useSessionStore(
        commandDraftStore,
        state => state.drafts[channelId],
    )
    const files = useSessionStore(uploadsStore, state => state.channels)
    return (
        !!draft &&
        isComplete(
            draft,
            name => files[commandFileKey(channelId, name)]?.length ?? 0,
            sentTextFor(session, channelId),
        )
    )
}

/**
 * The problems of the options to show, by option name: those of options left holding a value, and after a send was
 * tried, all of them.
 */
export function useOptionErrors(
    channelId: string,
    draft: CommandDraft | undefined,
): Record<string, string> {
    const session = useSession()
    const files = useSessionStore(uploadsStore, state => state.channels)
    const sentText = sentTextFor(session, channelId)
    const errors: Record<string, string> = {}
    for (const option of draft?.command.options ?? []) {
        if (!draft?.attempted && !draft?.touched.includes(option.name)) continue
        const problem = optionProblem(
            option,
            draft.values[option.name],
            files[commandFileKey(channelId, option.name)]?.length ?? 0,
            sentText,
        )
        if (problem) errors[option.name] = problem
    }
    return errors
}
