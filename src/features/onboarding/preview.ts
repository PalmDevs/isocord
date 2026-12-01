import { createStore } from 'zustand/vanilla'
import type { OnboardingPrompt } from '../../stores/guildOnboarding'
import type { OnboardingStep } from './steps'

// The gallery's made-up onboarding. Nothing of it is sent. In English only, like the rest of the gallery.

export type PreviewKind = 'full' | 'questions' | 'rules'

export const PREVIEW_SERVER = {
    id: '900000000000000010',
    name: 'Isocord Preview',
    icon: null,
}

const option = (
    id: string,
    title: string,
    emoji: string,
    description = '',
) => ({
    id,
    title,
    description,
    channelIds: [],
    roleIds: [],
    emoji: emoji ? { name: emoji } : undefined,
})

const PROMPTS: OnboardingPrompt[] = [
    {
        id: 'interests',
        title: 'What brings you here?',
        singleSelect: false,
        required: true,
        inOnboarding: true,
        type: 0,
        options: [
            option('news', 'News', '📰', 'Releases and announcements'),
            option('help', 'Help', '🛟', 'Ask questions, get answers'),
            option('chat', 'Chatting', '💬'),
            option('art', 'Art', '🎨', 'Share what you make'),
        ],
    },
    {
        id: 'platform',
        title: 'Which platform do you use the most?',
        singleSelect: true,
        required: false,
        inOnboarding: true,
        type: 0,
        options: [
            option('android', 'Android', ''),
            option('ios', 'iOS', ''),
            option('desktop', 'Desktop', ''),
        ],
    },
    {
        id: 'country',
        title: 'Where are you from? A long question wraps onto a second line.',
        singleSelect: true,
        required: false,
        inOnboarding: true,
        type: 1,
        options: Array.from({ length: 20 }, (_, index) =>
            option(`country-${index}`, `Country ${index + 1}`, '🌍'),
        ),
    },
]

const RULES = [
    'Be kind. **No harassment**, hate speech or personal attacks.',
    'Keep to the topic of each channel.',
    'No spam or self-promotion without asking a moderator first.',
    'No age-restricted content.',
    'Found a problem? See [the guidelines](https://discord.com/guidelines) and tell a moderator.',
]

const QUESTIONS: OnboardingStep[] = PROMPTS.map(prompt => ({
    kind: 'prompt',
    prompt,
}))
const RULES_STEP: OnboardingStep = { kind: 'rules', rules: RULES }

export const PREVIEW_STEPS: Record<PreviewKind, OnboardingStep[]> = {
    full: [...QUESTIONS, RULES_STEP],
    questions: QUESTIONS,
    rules: [RULES_STEP],
}

/** The answers, kept across the steps' screens. Opening the preview again clears them. */
export const previewResponses = createStore<{ responses: string[] }>(() => ({
    responses: [],
}))
