import { makeMutable } from 'react-native-reanimated'
import { createStore } from 'zustand/vanilla'
import { defineStore } from '../../core/session'
import { VoiceGesture } from './constants'
import type { SharedValue } from 'react-native-reanimated'
import type { VoiceRecording } from '../../native/IsocordVoiceRecorder'

/**
 * VoiceMessageRecordingStatus, plus `stopped`: the mic was asked for, it records, or it stopped at the limit and
 * waits for the release.
 */
export type RecordingStatus = 'requested' | 'started' | 'stopped'

/** VoiceMessagesUIStore: the recording under way, for the button and the overlay. */
export interface VoiceMessageState {
    /** The chat being recorded for. The overlay shows over its composer. */
    channelId: string | null
    status: RecordingStatus | null
    /** Counts recordings, so a late answer for an earlier one is dropped (`recordingId`). */
    attempt: number
    /** `startTimeMillis`: when the mic started. */
    startedAt: number | null
    gesture: VoiceGesture
    /** The latest levels, from 0 to 1, for the live waveform. */
    levels: number[]
    /** `savedVoiceMessageUploadData`: stopped at the limit. Null while that stop is on its way. */
    saved: VoiceRecording | null
    /** The chat whose button shows "Hold to record", after a press too short to record. */
    hintChannelId: string | null
    /** The held button's rise, written by the gesture: 0 at rest, -LOCK_THRESHOLD at the lock. */
    lift: SharedValue<number>
}

export const IDLE = {
    channelId: null,
    status: null,
    startedAt: null,
    gesture: VoiceGesture.SENDING,
    levels: [],
    saved: null,
} satisfies Partial<VoiceMessageState>

export const voiceMessageStore = defineStore('voiceMessages', () =>
    createStore<VoiceMessageState>(() => ({
        ...IDLE,
        attempt: 0,
        hintChannelId: null,
        lift: makeMutable(0),
    })),
)
