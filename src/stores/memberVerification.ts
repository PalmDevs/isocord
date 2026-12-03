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
    label?: string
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

/** fetchVerificationForm for the server's settings: the form as it is, without the store. */
export const fetchRulesForm = (session: Session, guildId: string) =>
    session.rest.get<VerificationForm>(
        Endpoint.guildMemberVerification(guildId),
        { query: { with_guild: false } },
    )

/**
 * updateVerificationForm: sets the rules of the form, keeping its other fields. `label` is the TERMS field's
 * text when the form has none yet. Ours: the form is on while it has any field.
 */
export async function updateRules(
    session: Session,
    guildId: string,
    form: VerificationForm,
    rules: string[],
    label: string,
): Promise<void> {
    const terms = form.form_fields.find(
        field => field.field_type === TERMS_FIELD,
    )
    const others = form.form_fields.filter(field => field !== terms)
    const fields = rules.length
        ? [
              {
                  field_type: TERMS_FIELD,
                  label: terms?.label ?? label,
                  required: true,
                  values: rules,
              },
              ...others,
          ]
        : others
    await session.rest.patch(Endpoint.guildMemberVerification(guildId), {
        body: { form_fields: fields, enabled: fields.length > 0 },
    })
}
