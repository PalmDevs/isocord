import { GuildMemberFlags, VerificationLevel } from './guild'
import { snowflakeTimestamp } from './snowflake'

/** Constants VerificationCriteria: minutes an account, and a membership, must be old. */
export const VerificationCriteria = { ACCOUNT_AGE: 5, MEMBER_AGE: 10 } as const

const MINUTE_MS = 60_000

/** What keeps the user from sending in a server. A deadline is when an age requirement is met. */
export type VerificationFailure =
    | { kind: 'claim' | 'phone' | 'email' }
    | { kind: 'newMember' | 'newAccount'; deadline: number }

interface VerifyingGuild {
    ownerId: string
    joinedAt: string
    verificationLevel?: number
    myRoles: string[]
    myMemberFlags?: number
}

/** The current user, as READY and USER_UPDATE send them. A field not known yet is undefined and fails nothing. */
interface VerifyingUser {
    id: string
    email?: string | null
    verified?: boolean
    phone?: string | null
}

/**
 * GuildVerificationStore.recomputeGuild, in the order ChatInputGuardWrapper shows the failures. Left out: staff, the
 * verification role, and that managed roles, and any role in a server with onboarding, don't count.
 */
export function verificationFailure(
    guild: VerifyingGuild,
    user: VerifyingUser,
    now: number,
): VerificationFailure | undefined {
    const level = guild.verificationLevel ?? VerificationLevel.NONE
    if (
        level === VerificationLevel.NONE ||
        guild.ownerId === user.id ||
        user.phone ||
        guild.myRoles.length > 0 ||
        (guild.myMemberFlags ?? 0) & GuildMemberFlags.BYPASSES_VERIFICATION
    )
        return undefined
    // Every level from LOW asks for a claimed and verified account.
    if (user.email === null) return { kind: 'claim' }
    if (level >= VerificationLevel.VERY_HIGH && user.phone === null)
        return { kind: 'phone' }
    if (user.verified === false) return { kind: 'email' }
    const member =
        Date.parse(guild.joinedAt) + VerificationCriteria.MEMBER_AGE * MINUTE_MS
    if (level >= VerificationLevel.HIGH && member > now)
        return { kind: 'newMember', deadline: member }
    const account =
        snowflakeTimestamp(user.id) +
        VerificationCriteria.ACCOUNT_AGE * MINUTE_MS
    if (level >= VerificationLevel.MEDIUM && account > now)
        return { kind: 'newAccount', deadline: account }
    return undefined
}
