import { Endpoint } from '../../core/api/paths'
import { GuildMemberFlags } from '../../core/discord/guild'
import { navigateRoot } from '../../core/rootNavigation'
import { guildOnboardingStore } from '../../stores/guildOnboarding'
import { guildsStore } from '../../stores/guilds'
import {
    acceptRules,
    fetchVerificationForm,
    memberVerificationStore,
} from '../../stores/memberVerification'
import {
    fetchOnboarding,
    responsesBody,
    withAnswer,
} from '../channelBrowser/onboarding'
import {
    hasIncompleteOnboarding,
    hasPendingRules,
    onboardingSteps,
} from './steps'
import type { Session } from '../../core/session'
import type {
    OnboardingOption,
    OnboardingPrompt,
} from '../../stores/guildOnboarding'
import type { PreviewKind } from './preview'
import type { OnboardingStep } from './steps'

/** The server's identity, for one the user is not in yet. */
export interface OnboardingServer {
    name: string
    icon: string | null
}

export interface OnboardingParams {
    guildId: string
    server?: OnboardingServer
    /** Each step is a screen of its own, so Back and its preview go through them. */
    step?: number
    /** The gallery's made-up server. */
    preview?: PreviewKind
}

const guildOf = (session: Session, guildId: string) =>
    session.get(guildsStore).getState().guilds[guildId]

/** Fetches what a server's steps are made of. Never rejects: what could not be fetched has no step. */
export async function loadOnboarding(
    session: Session,
    guildId: string,
): Promise<void> {
    const guild = guildOf(session, guildId)
    await Promise.all([
        guild &&
            hasIncompleteOnboarding(guild) &&
            fetchOnboarding(session, guildId),
        (!guild || hasPendingRules(guild)) &&
            fetchVerificationForm(session, guildId),
    ])
}

/** The steps left to the user, from what is held. */
export const stepsOf = (session: Session, guildId: string): OnboardingStep[] =>
    onboardingSteps(
        guildOf(session, guildId),
        session.get(guildOnboardingStore).getState().byGuild[guildId],
        session.get(memberVerificationStore).getState().forms[guildId],
    )

/**
 * doGuildOnboarding: opens what the user has to do in a server, over the current screen. Returns false when there is
 * nothing to do, or `wanted` no longer says so once it is loaded.
 */
export async function openOnboarding(
    session: Session,
    guildId: string,
    server?: OnboardingServer,
    wanted: () => boolean = () => true,
): Promise<boolean> {
    await loadOnboarding(session, guildId)
    if (!wanted() || stepsOf(session, guildId).length === 0) return false
    const params: OnboardingParams = { guildId, server }
    // The screen that asked may be gone by now.
    navigateRoot('onboarding', params)
    return true
}

/** GuildOnboardingActionCreators.selectOption: held until the steps are finished. */
export function answerPrompt(
    session: Session,
    guildId: string,
    prompt: OnboardingPrompt,
    option: OnboardingOption,
    selected: boolean,
): void {
    session.get(guildOnboardingStore).setState(state => {
        const onboarding = state.byGuild[guildId]
        if (!onboarding) return state
        const responses = withAnswer(
            onboarding.responses,
            prompt,
            option,
            selected,
        )
        return {
            byGuild: {
                ...state.byGuild,
                [guildId]: { ...onboarding, responses },
            },
        }
    })
}

/**
 * Accepts the rules, then completes the onboarding (completeOnboarding). Account writes. Rejects when either fails.
 * Trying again repeats only what did.
 */
export async function finishOnboarding(
    session: Session,
    guildId: string,
    steps: readonly OnboardingStep[],
): Promise<void> {
    const guild = guildOf(session, guildId)
    if (
        steps.some(step => step.kind === 'rules') &&
        (!guild || guild.myPending)
    )
        await acceptRules(session, guildId)
    const prompts = steps.flatMap(step =>
        step.kind === 'prompt' ? [step.prompt] : [],
    )
    if (prompts.length === 0) return
    const responses =
        session.get(guildOnboardingStore).getState().byGuild[guildId]
            ?.responses ?? []
    await session.rest.post(Endpoint.guildOnboardingResponses(guildId), {
        body: responsesBody(prompts, responses),
    })
    // GUILD_MEMBER_UPDATE says the same later, with the roles.
    session.get(guildsStore).setState(state => {
        const current = state.guilds[guildId]
        if (!current) return state
        return {
            guilds: {
                ...state.guilds,
                [guildId]: {
                    ...current,
                    myMemberFlags:
                        (current.myMemberFlags ?? 0) |
                        GuildMemberFlags.COMPLETED_ONBOARDING,
                },
            },
        }
    })
}
