import { useSessionStore } from '../../../../core/react'
import { composerStore } from '../state/composerStore'
import { useComposerState } from '../state/useComposer'
import { commandDraftStore } from './commandStore'
import type { CommandDraft } from './commandStore'

/**
 * Whether the composer takes slash commands: the chat's own, not a thread's first message, a forward or a share,
 * and not while a message is edited. Their drafts are kept apart, but a command is the channel's.
 */
export function useTakesCommands(channelId: string): boolean {
    const apart = useComposerState(
        state => state.creatingThread || state.attached,
    )
    const editing = useSessionStore(
        composerStore,
        state => channelId in state.editing,
    )
    return !apart && !editing
}

/** The command being filled in this composer, or undefined (see useTakesCommands). */
export function useCommandDraft(channelId: string): CommandDraft | undefined {
    const takes = useTakesCommands(channelId)
    const draft = useSessionStore(
        commandDraftStore,
        state => state.drafts[channelId],
    )
    return takes ? draft : undefined
}

/** Whether a command is being filled in this composer. */
export const useCommandActive = (channelId: string): boolean =>
    useCommandDraft(channelId) !== undefined
