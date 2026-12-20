import { AppState } from 'react-native'
import { logger } from '../../core/log'
import { showToast } from '../../design/components/overlays/toastStore'
import { t } from '../../i18n'
import haptics from '../../native/IsocordHaptics'
import recorder from '../../native/IsocordVoiceRecorder'
import { send } from '../chat/composer/outbox/outbox'
import { composerStore, setReply } from '../chat/composer/state/composerStore'
import { addAttachments, channelMaxFileSize, clearAttachments } from '../upload'
import { requestMicrophone } from '../voice/joinChecks'
import { MAX_DURATION_MS, MIN_DURATION_MS, VoiceGesture } from './constants'
import { IDLE, voiceMessageStore } from './store'
import type { Feature } from '../../core/feature'
import type { Session } from '../../core/session'
import type { VoiceRecording } from '../../native/IsocordVoiceRecorder'
import type { RecordingStatus } from './store'

const log = logger('VoiceMessages')

/** The levels the live waveform keeps: more bars than a phone-wide row draws, at 6 dp each. */
const LIVE_LEVELS = 128

/** A session's stop at the limit, on its way, for the release that sends it. */
const stopsAtLimit = new WeakMap<Session, Promise<VoiceRecording | null>>()

const storeOf = (session: Session) => session.get(voiceMessageStore)

/** VoiceMessageUtils.triggerHaptic: IMPACT_LIGHT on Android. */
export const triggerHaptic = () => haptics.impactLight()

/** Returns whether this device records voice messages: Android 10 and later. */
export const voiceMessagesSupported = () => recorder.supported

/**
 * VoiceMessageButton's startRecording: asks for the microphone, then records for the chat. `locked` records without
 * the finger, as the button's accessibility action does.
 */
export async function startRecording(
    session: Session,
    channelId: string,
    locked = false,
): Promise<void> {
    const store = storeOf(session)
    const state = store.getState()
    if (state.status !== null || !recorder.supported) return
    const attempt = state.attempt + 1
    store.setState({
        ...IDLE,
        channelId,
        status: 'requested',
        attempt,
        gesture: locked ? VoiceGesture.LOCKED : VoiceGesture.SENDING,
        hintChannelId: null,
    })
    const current = () => {
        const now = store.getState()
        return now.attempt === attempt && now.status === 'requested'
    }
    const granted = await requestMicrophone()
    if (!current()) return
    if (!granted) return store.setState(IDLE)
    try {
        await recorder.start()
    } catch (error) {
        // Not the message, which can hold the file's path.
        log.warn(`Recording failed to start (${errorName(error)})`)
        if (!current()) return
        store.setState(IDLE)
        // ToastUtils.showVoiceRecordingFailed
        showToast({
            key: 'VOICE_MESSAGES_RECORDING_FAILED',
            content: t('voiceMessages.startFailed'),
            variant: 'critical',
        })
        return
    }
    // Released while the microphone opened.
    if (!current()) return recorder.cancel()
    store.setState({ status: 'started', startedAt: Date.now() })
    triggerHaptic()
}

/**
 * VoiceMessageButton's VOICE_MESSAGE_SEND handler: ends the recording, then sends it unless `cancel`. A recording
 * shorter than MIN_DURATION_MS is dropped, and the button shows "Hold to record".
 */
export async function finishRecording(
    session: Session,
    cancel: boolean,
): Promise<void> {
    const store = storeOf(session)
    const { status, channelId, saved } = store.getState()
    if (status === null || channelId === null) return
    store.setState(IDLE)
    const recording = await endRecording(session, status, saved, cancel)
    if (cancel) return
    if (!recording || recording.durationSecs < MIN_DURATION_MS / 1000) {
        store.setState({ hintChannelId: channelId })
        return
    }
    sendRecording(session, channelId, recording)
}

/** endAudioRecording: the recording to send, or null when there is none. */
async function endRecording(
    session: Session,
    status: RecordingStatus,
    saved: VoiceRecording | null,
    cancel: boolean,
): Promise<VoiceRecording | null> {
    const atLimit = stopsAtLimit.get(session)
    stopsAtLimit.delete(session)
    // startRecording sees the reset and cancels once the microphone opens.
    if (status === 'requested') return null
    // Stopped already: its file is kept until the next launch, even when cancelled.
    if (status === 'stopped') return saved ?? (await atLimit) ?? null
    if (cancel) {
        recorder.cancel()
        return null
    }
    try {
        return await recorder.stop()
    } catch (error) {
        log.info(`Nothing was recorded (${errorName(error)})`)
        return null
    }
}

/** VoiceMessageButton's sendMessage: the file alone, flagged as a voice message, with the chat's reply. */
function sendRecording(
    session: Session,
    channelId: string,
    recording: VoiceRecording,
) {
    const key = `voiceMessage.${channelId}`
    addAttachments(
        session,
        key,
        [
            {
                uri: recording.uri,
                filename: recording.filename,
                mimeType: recording.mimeType,
                durationSecs: recording.durationSecs,
                waveform: recording.waveform,
            },
        ],
        // Its list is not a channel: the send uploads it for the chat (uploadAll's target).
        { maxFileSize: channelMaxFileSize(session, channelId), defer: true },
    )
    const reply = session.get(composerStore).getState().replies[channelId]
    const sent = send(session, channelId, {
        content: '',
        silent: false,
        reply,
        files: key,
        voiceMessage: true,
    })
    if (!sent) return clearAttachments(session, key)
    setReply(session, channelId, null)
}

/** Adds a level to the live waveform, and stops at the limit as the engine's VoiceActivity listener does. */
function addLevel(session: Session, level: number) {
    const store = storeOf(session)
    const { status, startedAt, levels } = store.getState()
    if (status !== 'started' || startedAt === null) return
    store.setState({ levels: [...levels.slice(1 - LIVE_LEVELS), level] })
    if (Date.now() - startedAt >= MAX_DURATION_MS) stopAtLimit(session)
}

/** stopAndCacheAudioRecording: the recording waits for the release, or the send button once locked. */
function stopAtLimit(session: Session) {
    const store = storeOf(session)
    store.setState({ status: 'stopped' })
    const stop = recorder.stop().catch(error => {
        log.warn(`Stopping at the limit failed (${errorName(error)})`)
        return null
    })
    stopsAtLimit.set(session, stop)
    void stop.then(saved => {
        if (stopsAtLimit.get(session) === stop) store.setState({ saved })
    })
}

const errorName = (error: unknown) =>
    error instanceof Error ? error.name : 'unknown'

/**
 * The live levels, and the stop when the app leaves the foreground (VoiceMessageOverlay's AppState listener),
 * with the reference's toast once it is back (VoiceMessageButton).
 */
export const voiceMessagesFeature: Feature = {
    name: 'voiceMessages',
    setup: session => {
        const stopLevels = recorder.onLevel(level => addLevel(session, level))
        let cancelledInBackground = false
        const app = AppState.addEventListener('change', state => {
            if (state === 'active') {
                if (cancelledInBackground)
                    showToast({
                        key: 'VOICE_MESSAGE_CANCELLED_ON_BACKGROUND',
                        content: t('voiceMessages.cancelledOnBackground'),
                        variant: 'critical',
                    })
                cancelledInBackground = false
                return
            }
            // Not while it waits for the microphone: the permission prompt pauses the app too.
            const { status } = storeOf(session).getState()
            if (status !== 'started' && status !== 'stopped') return
            cancelledInBackground = true
            void finishRecording(session, true)
        })
        return () => {
            stopLevels()
            app.remove()
            if (storeOf(session).getState().status !== null) recorder.cancel()
        }
    },
}
