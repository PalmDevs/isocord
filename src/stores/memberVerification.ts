import { createStore } from 'zustand/vanilla'
import { Endpoint } from '../core/api/paths'
import { logger } from '../core/log'
import { defineStore } from '../core/session'
import { guildsStore } from './guilds'
import type { Session } from '../core/session'

const log = logger('MemberVerification')

/** VerificationFormFieldTypes, the one shown. */
export const TERMS_FIELD = 'TERMS'

export interface VerificationField {
    field_type: string
    required?: boolean
    /** The rules of a TERMS field. */
    values?: string[] | null
}

export interface VerificationForm {
    version?: string
    form_fields: VerificationField[]
}

interface MemberVerificationState {
    /** MemberVerificationFormStore, by server. */
    forms: Record<string, VerificationForm>
}

export const memberVerificationStore = defineStore('memberVerification', () =>
    createStore<MemberVerificationState>(() => ({ forms: {} })),
)

/** getRulesPrompt: the form's rules. */
export const rulesOf = (form: VerificationForm): string[] | undefined =>
    form.form_fields.find(field => field.field_type === TERMS_FIELD)?.values ??
    undefined

/** fetchVerificationForm: the membership screening of a server, which the user may not have joined yet. */
export async function fetchVerificationForm(
    session: Session,
    guildId: string,
): Promise<void> {
    const member =
        session.get(guildsStore).getState().guilds[guildId] !== undefined
    try {
        const form = await session.rest.get<VerificationForm>(
            Endpoint.guildMemberVerification(guildId),
            { query: { with_guild: !member } },
        )
        session.get(memberVerificationStore).setState(state => ({
            forms: { ...state.forms, [guildId]: form },
        }))
    } catch (error) {
        log.warn('Could not fetch the membership screening', error)
    }
}

/** submitVerificationForm: agrees to the rules (an account write). */
export async function acceptRules(
    session: Session,
    guildId: string,
): Promise<void> {
    const form = session.get(memberVerificationStore).getState().forms[guildId]
    if (!form) return
    await session.rest.put(Endpoint.guildJoinRequest(guildId), {
        body: {
            version: form.version,
            form_fields: form.form_fields.map(field =>
                field.field_type === TERMS_FIELD
                    ? { ...field, response: true }
                    : field,
            ),
        },
    })
    // GUILD_MEMBER_UPDATE says the same later. A retry of the steps after it must not send the rules again.
    session.get(guildsStore).setState(state => {
        const guild = state.guilds[guildId]
        return guild
            ? {
                  guilds: {
                      ...state.guilds,
                      [guildId]: { ...guild, myPending: false },
                  },
              }
            : state
    })
}
