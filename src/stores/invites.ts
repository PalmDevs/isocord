import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../core/api/paths'
import { ApiError } from '../core/api/rest'
import { InviteErrorCode } from '../core/discord/invite'
import { logger } from '../core/log'
import { defineStore } from '../core/session'
import { holdGuildProfile } from './guildProfile'
import type { AcceptedInvite, Invite } from '../core/discord/invite'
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
 * banned when the account is banned from the server (handleInviteResolveFailure). With `retry`, one that failed is
 * asked for again: it may only have been the network.
 */
export async function resolveInvite(
    session: Session,
    code: string,
    retry = false,
): Promise<void> {
    const held = session.get(invitesStore).getState().invites[code]
    if (held && !(retry && held.state === 'expired')) return
    setEntry(session, code, { state: 'resolving' })
    try {
        const invite = await session.rest.get<Invite>(Endpoint.invite(code), {
            query: {
                with_counts: true,
                with_expiration: true,
                with_permissions: true,
            },
        })
        // GuildProfileStore handleInviteResolveOrCreate.
        if (invite.guild && invite.profile)
            holdGuildProfile(session, invite.guild.id, invite.profile)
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
 * (INVITE_ACCEPT_FAILURE). Returns the accepted invite, undefined when it was not accepted.
 */
export async function acceptInvite(
    session: Session,
    code: string,
): Promise<AcceptedInvite | undefined> {
    const entry = session.get(invitesStore).getState().invites[code]
    if (!entry?.invite || entry.state === 'accepting') return undefined
    const { invite } = entry
    setEntry(session, code, { state: 'accepting', invite })
    try {
        const accepted = await session.rest.post<AcceptedInvite>(
            Endpoint.invite(code),
            {
                body: {
                    session_id: session.gateway.currentSessionId ?? undefined,
                },
            },
        )
        setEntry(session, code, { state: 'resolved', invite })
        return accepted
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
        return undefined
    }
}
