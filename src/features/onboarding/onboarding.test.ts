/// <reference types="bun" />
import { beforeEach, describe, expect, test } from 'bun:test'
import { createStore } from 'zustand/vanilla'
import { stubNativeModules } from '../chat/rows/nativeStubs'
import type { Session } from '../../core/session'
import type {
    GuildOnboarding,
    OnboardingPrompt,
} from '../../stores/guildOnboarding'
import type { Guild } from '../../stores/guilds'
import type { VerificationForm } from '../../stores/memberVerification'

await stubNativeModules()
const { hasIncompleteOnboarding, hasPendingRules, onboardingSteps } =
    await import('./steps')
const { answerPrompt, finishOnboarding, loadOnboarding, stepsOf } =
    await import('./flow')
const { responsesBody, withAnswer } = await import(
    '../channelBrowser/onboarding'
)
const { createGuild, waitForGuild } = await import('../../stores/guildActions')
const { guildOnboardingStore } = await import('../../stores/guildOnboarding')
const { guildsStore } = await import('../../stores/guilds')
const { memberVerificationStore } = await import(
    '../../stores/memberVerification'
)

const STARTED = 8
const COMPLETED = 2
const GATE = 'MEMBER_VERIFICATION_GATE_ENABLED'
const MANUAL = 'MEMBER_VERIFICATION_MANUAL_APPROVAL'

const prompt = (
    id: string,
    changes: Partial<OnboardingPrompt> = {},
): OnboardingPrompt => ({
    id,
    title: id,
    singleSelect: false,
    required: false,
    inOnboarding: true,
    type: 0,
    options: ['a', 'b'].map(letter => ({
        id: `${id}-${letter}`,
        title: letter,
        description: '',
        channelIds: [],
        roleIds: [],
    })),
    ...changes,
})
const option = (from: OnboardingPrompt, index: number) => {
    const found = from.options[index]
    if (!found) throw new Error('no option')
    return found
}
const guild = (changes: Partial<Guild> = {}) =>
    ({
        id: 'g',
        features: ['GUILD_ONBOARDING', GATE],
        myMemberFlags: STARTED,
        myPending: true,
        ...changes,
    }) as Guild
const onboarding = (
    prompts = [prompt('one'), prompt('two')],
    enabled = true,
): GuildOnboarding => ({
    enabled,
    prompts,
    defaultChannelIds: [],
    responses: [],
    fetchedAt: Date.now(),
})
const form = (...extra: VerificationForm['form_fields']): VerificationForm => ({
    version: 'v1',
    form_fields: [
        { field_type: 'TERMS', required: true, values: ['Be kind', 'No spam'] },
        ...extra,
    ],
})
const kinds = (...args: Parameters<typeof onboardingSteps>) =>
    onboardingSteps(...args).map(step =>
        step.kind === 'prompt' ? step.prompt.id : step.kind,
    )

describe('the steps', () => {
    test('the questions come first, then the rules', () => {
        expect(kinds(guild(), onboarding(), form())).toEqual([
            'one',
            'two',
            'rules',
        ])
    })
    test('questions outside onboarding are left for Channels & Roles', () => {
        const prompts = [prompt('one', { inOnboarding: false }), prompt('two')]
        expect(
            kinds(guild({ myPending: false }), onboarding(prompts), form()),
        ).toEqual(['two'])
    })
    test('a finished, not started or disabled onboarding asks nothing', () => {
        for (const flags of [STARTED | COMPLETED, 0, undefined])
            expect(
                kinds(guild({ myMemberFlags: flags }), onboarding(), form()),
            ).toEqual(['rules'])
        expect(kinds(guild(), onboarding(undefined, false), form())).toEqual([
            'rules',
        ])
        expect(
            kinds(guild({ features: [GATE] }), onboarding(), form()),
        ).toEqual(['rules'])
    })
    test('the rules are only for a pending member of a server with the gate', () => {
        expect(kinds(guild({ myPending: false }), undefined, form())).toEqual(
            [],
        )
        expect(kinds(guild({ features: [] }), undefined, form())).toEqual([])
        expect(kinds(guild(), undefined, undefined)).toEqual([])
    })
    test('an application is not a rules step', () => {
        expect(
            kinds(guild({ features: [GATE, MANUAL] }), undefined, form()),
        ).toEqual([])
        const question = { field_type: 'PARAGRAPH', required: true }
        expect(kinds(guild(), undefined, form(question))).toEqual([])
        expect(
            kinds(guild(), undefined, form({ ...question, required: false })),
        ).toEqual(['rules'])
        expect(kinds(guild(), undefined, { form_fields: [] })).toEqual([])
    })
    test('a server the user is not in yet only has its rules', () => {
        expect(kinds(undefined, onboarding(), form())).toEqual(['rules'])
    })
    test('what opens by itself, and what the chat input offers', () => {
        expect(hasIncompleteOnboarding(guild())).toBe(true)
        expect(
            hasIncompleteOnboarding(guild({ myMemberFlags: COMPLETED })),
        ).toBe(false)
        expect(hasPendingRules(guild())).toBe(true)
        expect(hasPendingRules(guild({ features: [GATE, MANUAL] }))).toBe(false)
    })
})

describe('the answers', () => {
    const many = prompt('many')
    const single = prompt('single', { singleSelect: true })

    test('several can be picked and dropped', () => {
        const picked = withAnswer(['other'], many, option(many, 0), true)
        const both = withAnswer(picked, many, option(many, 1), true)
        expect(both).toEqual(['other', 'many-a', 'many-b'])
        expect(withAnswer(both, many, option(many, 0), false)).toEqual([
            'other',
            'many-b',
        ])
    })
    test('a single-select question keeps one', () => {
        const first = withAnswer(['other'], single, option(single, 0), true)
        expect(withAnswer(first, single, option(single, 1), true)).toEqual([
            'other',
            'single-b',
        ])
        expect(withAnswer(first, single, option(single, 0), false)).toEqual([
            'other',
        ])
    })
    test('only those of the prompts sent are sent, all of which count as seen', () => {
        const body = responsesBody([many], ['many-b', 'single-a'])
        expect(body.onboarding_responses).toEqual(['many-b'])
        expect(Object.keys(body.onboarding_prompts_seen)).toEqual(['many'])
        expect(Object.keys(body.onboarding_responses_seen)).toEqual([
            'many-a',
            'many-b',
        ])
    })
})

describe('the requests', () => {
    let requests: Array<{
        method: string
        path: string
        body?: any
        query?: any
    }>
    let failing: string[]
    let session: Session
    const guilds = createStore(() => ({
        guilds: {} as Record<string, Guild>,
    }))
    const prompts = createStore(() => ({
        byGuild: {} as Record<string, GuildOnboarding>,
    }))
    const forms = createStore(() => ({
        forms: {} as Record<string, VerificationForm>,
    }))

    beforeEach(() => {
        requests = []
        failing = []
        guilds.setState({ guilds: { g: guild() } }, true)
        prompts.setState({ byGuild: { g: onboarding() } }, true)
        forms.setState({ forms: { g: form() } }, true)
        const send =
            (method: string) =>
            async (path: string, options: { body?: any; query?: any } = {}) => {
                requests.push({ method, path, ...options })
                if (failing.includes(path)) throw new Error('down')
                if (path.endsWith('member-verification')) return form()
                if (path.endsWith('onboarding'))
                    return {
                        enabled: true,
                        prompts: [],
                        default_channel_ids: [],
                    }
                return { id: 'new' }
            }
        session = {
            rest: {
                get: send('GET'),
                put: send('PUT'),
                post: send('POST'),
            },
            get: (definition: unknown) =>
                new Map<unknown, unknown>([
                    [guildsStore, guilds],
                    [guildOnboardingStore, prompts],
                    [memberVerificationStore, forms],
                ]).get(definition),
        } as unknown as Session
    })
    const sent = () => requests.map(({ method, path }) => `${method} ${path}`)
    const RULES = '/guilds/g/requests/@me'
    const RESPONSES = '/guilds/g/onboarding-responses'

    test('answers are held, and sent with the rules at the end', async () => {
        const steps = stepsOf(session, 'g')
        const first = steps[0]
        if (first?.kind !== 'prompt') throw new Error('no question')
        answerPrompt(session, 'g', first.prompt, option(first.prompt, 1), true)
        expect(requests).toEqual([])
        await finishOnboarding(session, 'g', steps)
        expect(sent()).toEqual([`PUT ${RULES}`, `POST ${RESPONSES}`])
        expect(requests[0]?.body).toEqual({
            version: 'v1',
            form_fields: [
                {
                    field_type: 'TERMS',
                    required: true,
                    values: ['Be kind', 'No spam'],
                    response: true,
                },
            ],
        })
        expect(requests[1]?.body.onboarding_responses).toEqual(['one-b'])
        expect(stepsOf(session, 'g')).toEqual([])
    })
    test('a retry does not send the rules again', async () => {
        const steps = stepsOf(session, 'g')
        failing = [RESPONSES]
        expect(finishOnboarding(session, 'g', steps)).rejects.toThrow()
        await Bun.sleep(0)
        failing = []
        requests = []
        await finishOnboarding(session, 'g', steps)
        expect(sent()).toEqual([`POST ${RESPONSES}`])
    })
    test('refused rules stop it there', async () => {
        failing = [RULES]
        const steps = stepsOf(session, 'g')
        expect(finishOnboarding(session, 'g', steps)).rejects.toThrow()
        await Bun.sleep(0)
        expect(sent()).toEqual([`PUT ${RULES}`])
        expect(guilds.getState().guilds.g?.myPending).toBe(true)
    })
    test('rules alone, and questions alone, send only their part', async () => {
        guilds.setState({ guilds: { g: guild({ myMemberFlags: 0 }) } })
        await finishOnboarding(session, 'g', stepsOf(session, 'g'))
        expect(sent()).toEqual([`PUT ${RULES}`])
        requests = []
        guilds.setState({ guilds: { g: guild({ myPending: false }) } })
        await finishOnboarding(session, 'g', stepsOf(session, 'g'))
        expect(sent()).toEqual([`POST ${RESPONSES}`])
    })
    test('only what is needed is loaded, and a failure is not an error', async () => {
        prompts.setState({ byGuild: {} })
        failing = ['/guilds/g/member-verification', '/guilds/g/onboarding']
        await loadOnboarding(session, 'g')
        expect(sent().sort()).toEqual([
            'GET /guilds/g/member-verification',
            'GET /guilds/g/onboarding',
        ])
        requests = []
        guilds.setState({
            guilds: { g: guild({ myPending: false, myMemberFlags: 0 }) },
        })
        await loadOnboarding(session, 'g')
        expect(requests).toEqual([])
    })
    test('the form of a server not joined yet is asked for as an outsider', async () => {
        guilds.setState({ guilds: {} })
        await loadOnboarding(session, 'g')
        expect(requests).toEqual([
            {
                method: 'GET',
                path: '/guilds/g/member-verification',
                query: { with_guild: true },
            },
        ])
    })
    test('a server is created from the default template', async () => {
        expect(await createGuild(session, 'Mine', null)).toBe('new')
        expect(requests[0]).toMatchObject({
            method: 'POST',
            path: '/guilds',
            body: {
                name: 'Mine',
                icon: null,
                guild_template_code: '2TffvPucqHkN',
            },
        })
    })
    test('a server is waited for until it is held', async () => {
        expect(await waitForGuild(session, 'g')).toBe(true)
        const waiting = waitForGuild(session, 'late')
        guilds.setState({ guilds: { late: guild({ id: 'late' }) } })
        expect(await waiting).toBe(true)
    })
})
