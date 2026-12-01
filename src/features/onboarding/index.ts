import { OnboardingScreen } from './OnboardingScreen'
import type { Feature } from '../../core/feature'

/** What a server asks of a new member: its customization questions and its rules. */
export const onboardingFeature: Feature = {
    name: 'onboarding',
    screens: { onboarding: OnboardingScreen },
}
