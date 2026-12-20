import type { HybridObject } from 'react-native-nitro-modules'

export interface VoiceRecording {
    /** `file://` uri of the Ogg Opus file. */
    uri: string
    /** The attachment's name and type, as the reference uploads it. */
    filename: string
    mimeType: string
    durationSecs: number
    /** The attachment's `waveform`: base64 of at most 256 levels from 0 to 255. */
    waveform: string
}

/**
 * Records voice messages (HybridIsocordVoiceRecorder.kt). Reference: MediaEngine `startLocalAudioRecording` and
 * `stopLocalAudioRecording`, with the waveform of VoiceMessageUtils.
 */
export interface IsocordVoiceRecorder
    extends HybridObject<{ android: 'kotlin' }> {
    /** Whether the device records Ogg Opus: Android 10 and later. */
    readonly supported: boolean
    /** Starts recording. Rejects when the microphone can't be opened. Needs RECORD_AUDIO. */
    start(): Promise<void>
    /** Stops recording and returns the file. */
    stop(): Promise<VoiceRecording>
    /** Stops a running recording and deletes its file. A stopped one's file is kept until the next launch. */
    cancel(): void
    /** Each level while recording, about every 100 ms, from 0 to 1. Returns the unsubscribe. */
    onLevel(listener: (level: number) => void): () => void
}
