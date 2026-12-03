import { createStore } from 'zustand/vanilla'

/** Error codes of an action that needs two-factor auth (Constants AbortCodes). */
export const MfaAbortCode = {
    MFA_REQUIRED: 60003,
    MFA_INVALID_CODE: 60008,
} as const

/** The challenge a 60003 response carries in `mfa`. */
export interface MfaRequired {
    ticket: string
    methods: { type: string }[]
}

/** Trades a code of the given method for the token that authorizes the retry (finishMFACheck). */
export type FinishMfa = (mfaType: string, code: string) => Promise<string>

export class MfaCancelledError extends Error {
    constructor() {
        super('Two-factor auth cancelled')
    }
}

interface PendingMfa {
    challenge: MfaRequired
    finish: FinishMfa
    resolve: (token: string) => void
    reject: (error: Error) => void
}

/** The challenge waiting for the user's code, rendered by the mfa feature. */
export const mfaStore = createStore<{ pending: PendingMfa | null }>(() => ({
    pending: null,
}))

/** superagentPatch's openMFAModal: asks the user for a code and returns the token for the retry. */
export function verifyMfa(
    challenge: MfaRequired,
    finish: FinishMfa,
): Promise<string> {
    return new Promise<string>((resolve, reject) => {
        mfaStore.getState().pending?.reject(new MfaCancelledError())
        mfaStore.setState({ pending: { challenge, finish, resolve, reject } })
    }).finally(() => mfaStore.setState({ pending: null }))
}
