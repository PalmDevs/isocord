import { MfaPrompt } from './MfaPrompt'
import type { Feature } from '../../core/feature'

/** The two-factor code prompt of actions that need it, for every account's requests. */
export const mfaFeature: Feature = {
    name: 'mfa',
    overlays: { mfa: MfaPrompt },
}
