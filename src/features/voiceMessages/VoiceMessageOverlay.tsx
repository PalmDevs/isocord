import { useIsFocused } from '@react-navigation/native'
import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withTiming,
} from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import { useModalOpen } from '../../design/components/overlays/ModalStack'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { VoiceGesture } from './constants'
import { LockPill } from './LockPill'
import { RecordingBar } from './RecordingBar'
import { finishRecording } from './recording'
import { voiceMessageStore } from './store'
import type { MessageKey } from '../../i18n'

/** VoiceMessageOverlay's entrance: after 500 ms, or as soon as the microphone records, so a tap never shows it. */
const APPEAR_DELAY_MS = 500
const APPEAR = { duration: 250, easing: Easing.quad }

/** VoiceMessagePrompt's text for what the release does. */
function promptKey(gesture: VoiceGesture, stopped: boolean): MessageKey | null {
    if (stopped)
        return gesture === VoiceGesture.SENDING
            ? 'voiceMessages.limitReleaseToSend'
            : gesture === VoiceGesture.CANCELLING
              ? 'voiceMessages.limitReleaseToCancel'
              : 'voiceMessages.limitReached'
    switch (gesture) {
        case VoiceGesture.SENDING:
            return 'voiceMessages.releaseToSend'
        case VoiceGesture.CANCELLING:
            return 'voiceMessages.releaseToCancel'
        case VoiceGesture.LOCKING:
            return 'voiceMessages.releaseToLock'
        default:
            return null
    }
}

function Prompt() {
    const gesture = useSessionStore(voiceMessageStore, state => state.gesture)
    const stopped = useSessionStore(
        voiceMessageStore,
        state => state.status === 'stopped',
    )
    const key = promptKey(gesture, stopped)
    if (!key) return null
    return (
        <View pointerEvents="none" style={styles.prompt}>
            <Text variant="text-xs/medium" color="INTERACTIVE_TEXT_DEFAULT">
                {t(key)}
            </Text>
        </View>
    )
}

/**
 * The recording over the composer's card: the bar in its place, the prompt above it and the lock pill above the
 * microphone. An action sheet or alert opening, or the chat losing focus, ends it unsent (VoiceMessageButton).
 */
function Overlay() {
    const session = useSession()
    const started = useSessionStore(
        voiceMessageStore,
        state => state.startedAt !== null,
    )
    const appear = useSharedValue(0)
    useEffect(() => {
        appear.set(withDelay(APPEAR_DELAY_MS, withTiming(1, APPEAR)))
    }, [appear])
    useEffect(() => {
        if (started) appear.set(withTiming(1, APPEAR))
    }, [started, appear])
    const modalOpen = useModalOpen()
    const focused = useIsFocused()
    useEffect(() => {
        if (modalOpen || !focused) void finishRecording(session, true)
    }, [modalOpen, focused, session])
    const style = useAnimatedStyle(() => ({ opacity: appear.get() }))
    return (
        <Animated.View pointerEvents="box-none" style={[styles.overlay, style]}>
            <Prompt />
            <LockPill appear={appear} />
            <RecordingBar />
        </Animated.View>
    )
}

/** VoiceMessageOverlay, over the card of the chat being recorded for. */
export function VoiceMessageOverlay({ channelId }: { channelId: string }) {
    const recording = useSessionStore(
        voiceMessageStore,
        state => state.channelId === channelId,
    )
    return recording ? <Overlay /> : null
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    return {
        // The card's place in the composer (cardWrap's padding).
        overlay: {
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: mobile.CHAT_INPUT_CONTAINER_HORIZONTAL_PADDING,
            right: mobile.CHAT_INPUT_CONTAINER_HORIZONTAL_PADDING,
        },
        prompt: {
            position: 'absolute',
            bottom: '100%',
            left: 0,
            right: 0,
            alignItems: 'center',
            paddingBottom: theme.space.PX_8,
        },
    }
})
