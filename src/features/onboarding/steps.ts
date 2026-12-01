import { GuildFeature, GuildMemberFlags } from '../../core/discord/guild'
import { rulesOf, TERMS_FIELD } from '../../stores/memberVerification'
import type {
    GuildOnboarding,
    OnboardingPrompt,
} from '../../stores/guildOnboarding'
import type { Guild } from '../../stores/guilds'
import type { VerificationForm } from '../../stores/memberVerification'

export type OnboardingStep =
    | { kind: 'prompt'; prompt: OnboardingPrompt }
    | { kind: 'rules'; rules: string[] }

type OnboardingGuild = Pick<Guild, 'features' | 'myMemberFlags' | 'myPending'>

/** GuildOnboardingManager._openOnboardingIfIncomplete: the user started the server's onboarding and hasn't finished. */
export function hasIncompleteOnboarding(guild: OnboardingGuild): boolean {
    const flags = guild.myMemberFlags ?? 0
    return (
        guild.features?.includes(GuildFeature.GUILD_ONBOARDING) === true &&
        (flags & GuildMemberFlags.STARTED_ONBOARDING) !== 0 &&
        (flags & GuildMemberFlags.COMPLETED_ONBOARDING) === 0
    )
}

/** shouldShowMembershipVerificationGate, in a server whose rules are all there is to accept. */
export const hasPendingRules = (guild: OnboardingGuild): boolean =>
    guild.myPending === true &&
    guild.features?.includes(GuildFeature.MEMBER_VERIFICATION_GATE_ENABLED) ===
        true &&
    !guild.features.includes(GuildFeature.MEMBER_VERIFICATION_MANUAL_APPROVAL)

/**
 * GuildOnboardingModal's screens: the questions, then the rules. Without `guild` the user is not in the server yet,
 * which its rules let them into. A form that asks for more than the rules has no step: it needs an application.
 */
export function onboardingSteps(
    guild: OnboardingGuild | undefined,
    onboarding: GuildOnboarding | undefined,
    form: VerificationForm | undefined,
): OnboardingStep[] {
    const steps: OnboardingStep[] = []
    if (guild && hasIncompleteOnboarding(guild) && onboarding?.enabled)
        for (const prompt of onboarding.prompts)
            if (prompt.inOnboarding) steps.push({ kind: 'prompt', prompt })
    const rules = form && rulesOf(form)
    if (
        rules &&
        (!guild || hasPendingRules(guild)) &&
        form.form_fields.every(
            field => field.field_type === TERMS_FIELD || !field.required,
        )
    )
        steps.push({ kind: 'rules', rules })
    return steps
}
