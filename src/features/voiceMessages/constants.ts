import { Easing } from 'react-native-reanimated'

/**
 * VoiceMessageAnimationState: what releasing the button does. Ordered as the overlay interpolates between them.
 * LOCKED keeps recording without the finger.
 */
export const VoiceGesture = {
    SENDING: 0,
    CANCELLING: 1,
    LOCKING: 2,
    LOCKED: 3,
} as const

export type VoiceGesture = (typeof VoiceGesture)[keyof typeof VoiceGesture]

/** VOICE_RECORDING_MIN_DURATION_MILLIS: a shorter recording is dropped, with the "Hold to record" hint. */
export const MIN_DURATION_MS = 500

/** VOICE_RECORDING_MAX_DURATION_MILLIS: recording stops here and waits to be sent. */
export const MAX_DURATION_MS = 1_199_500

/** VOICE_RECORDING_MAX_DURATION_OFFSET: the timer shows the limit plus this once stopped there (20:00). */
export const MAX_DURATION_OFFSET_MS = 500

/** VOICE_RECORDING_WARN_DURATION_MILLIS: the timer flashes red from here. */
export const WARN_DURATION_MS = 1_169_500

/** VOICE_RECORDING_REALLY_WARN_DURATION_MILLIS: and twice as fast from here. */
export const REALLY_WARN_DURATION_MS = 1_184_500

/** How far up the finger goes to lock the recording. 2.5 times VoiceMessageButton's LOCK_THRESHOLD (40). */
export const LOCK_THRESHOLD = 100

/** useDerivedColors' change between gesture states: 150 ms, linear. */
export const GESTURE_CHANGE = { duration: 150, easing: Easing.linear }
