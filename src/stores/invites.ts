import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../core/api/paths'
import { ApiError } from '../core/api/rest'
import { InviteErrorCode } from '../core/discord/invite'
import { logger } from '../core/log'
import { defineStore } from '../core/session'
import type { Invite } from '../core/discord/invite'
import type { Session } from '../core/session'

const log = logger('Invites')

/** Constants InviteStates (the ones the embed tells apart; accepted shows as resolved). */
export type InviteState =
    | 'resolving'
    | 'resolved'
    | 'expired'
    | 'banned'
    | 'accepting'
    | 'error'

/** What InviteStore.getInviteError holds: a failed accept. */
export interface InviteFailure {
    code?: number
    message?: string
}

export interface InviteEntry {
    state: InviteState
    invite?: Invite
    error?: InviteFailure
}

interface InvitesState {
    /** By invite code (InviteStore.getInvite). Held for the session only. */
    invites: Record<string, InviteEntry>
}

export const invitesStore = defineStore('invites', () =>
    createStore<InvitesState>(() => ({ invites: {} })),
)

function setEntry(session: Session, code: string, entry: InviteEntry) {
    session
        .get(invitesStore)
        .setState(state => ({ invites: { ...state.invites, [code]: entry } }))
}

/**
 * resolveInvite (as MessageCodedLinkManager asks for it): fetches an invite once. A failure shows as expired, or
 * banned when the account is banned from the server (handleInviteResolveFailure).
 */
export async function resolveInvite(
    session: Session,
    code: string,
): Promise<void> {
    if (session.get(invitesStore).getState().invites[code]) return
    setEntry(session, code, { state: 'resolving' })
    try {
        const invite = await session.rest.get<Invite>(Endpoint.invite(code), {
            query: {
                with_counts: true,
                with_expiration: true,
                with_permissions: true,
            },
        })
        setEntry(session, code, { state: 'resolved', invite })
    } catch (error) {
        log.debug('Resolving an invite failed')
        setEntry(session, code, {
            state:
                error instanceof ApiError &&
                error.code === InviteErrorCode.USER_BANNED
                    ? 'banned'
                    : 'expired',
        })
    }
}

/**
 * acceptInvite: joins the server (an account write). The card shows the failure the server gave
 * (INVITE_ACCEPT_FAILURE). Returns whether the invite was accepted.
 */
export async function acceptInvite(
    session: Session,
    code: string,
): Promise<boolean> {
    const entry = session.get(invitesStore).getState().invites[code]
    if (!entry?.invite || entry.state === 'accepting') return false
    const { invite } = entry
    setEntry(session, code, { state: 'accepting', invite })
    try {
        await session.rest.post(Endpoint.invite(code), {
            body: { session_id: session.gateway.currentSessionId ?? undefined },
        })
        setEntry(session, code, { state: 'resolved', invite })
        return true
    } catch (error) {
        log.warn('Accepting an invite failed', error)
        // A request that never got an answer (a cancelled captcha, no network) leaves the invite as it was.
        setEntry(
            session,
            code,
            error instanceof ApiError
                ? {
                      state: 'error',
                      invite,
                      error: {
                          code: error.code,
                          message: error.body?.message,
                      },
                  }
                : { state: 'resolved', invite },
        )
        return false
    }
}
