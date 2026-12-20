import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import { IconButton } from '../../design/components/buttons/IconButton'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { ActionSlot } from '../chat/composer/ActionButton'
import { cooldownText } from '../chat/composer/TypingIndicator'
import {
    MAX_DURATION_MS,
    MAX_DURATION_OFFSET_MS,
    REALLY_WARN_DURATION_MS,
    VoiceGesture,
    WARN_DURATION_MS,
} from './constants'
import { finishRecording, triggerHaptic } from './recording'
import { SendLockButton } from './SendLockButton'
import { voiceMessageStore } from './store'

/** VoiceMessageChat's WaveformBar: 2 wide, 4 apart, up to 20 tall, the level scaled up by 1.25. */
const BAR_WIDTH = 2
const BAR_GAP = 4
const BAR_MIN_HEIGHT = 2
const BAR_MAX_HEIGHT = 20
const BAR_GAIN = 1.25

/** VoiceMessageStoreDuration: the timer's tick, and how fast it flashes near the limit (always 1 s with reduced motion). */
const TICK_MS = 100
const WARN_FLASH_MS = 500
const REALLY_WARN_FLASH_MS = 250
const REDUCED_FLASH_MS = 1000

/** ScrollingWaveform: the latest levels, newest on the right, as many as fit plus two. */
function LiveWaveform() {
    const levels = useSessionStore(voiceMessageStore, state => state.levels)
    const [fits, setFits] = useState(0)
    const shown = fits > 0 ? levels.slice(-fits) : []
    return (
        <View
            style={styles.waveform}
            onLayout={event =>
                setFits(
                    Math.round(
                        event.nativeEvent.layout.width / (BAR_WIDTH + BAR_GAP),
                    ) + 2,
                )
            }
        >
            {shown.map((level, index) => (
                <View
                    // biome-ignore lint/suspicious/noArrayIndexKey: bars are places in the row, refilled as it scrolls
                    key={index}
                    style={styles.waveBar(
                        Math.max(
                            BAR_MIN_HEIGHT,
                            BAR_MAX_HEIGHT * Math.min(1, level * BAR_GAIN),
                        ),
                    )}
                />
            ))}
        </View>
    )
}

/** Returns how far the flashing has gone near the limit: null before WARN_DURATION_MS, `ended` once stopped there. */
function warning(elapsed: number, stopped: boolean) {
    if (stopped) return 'ended'
    if (elapsed > REALLY_WARN_DURATION_MS) return 'reallyWarn'
    if (elapsed > WARN_DURATION_MS) return 'warn'
    return null
}

/** VoiceMessageStoreDuration and DurationLabel: the red dot while recording and the time, red near the limit. */
function RecordingTimer() {
    const startedAt = useSessionStore(
        voiceMessageStore,
        state => state.startedAt,
    )
    const stopped = useSessionStore(
        voiceMessageStore,
        state => state.status === 'stopped',
    )
    const reducedMotion = useReducedMotion()
    const [now, setNow] = useState(Date.now)
    const [critical, setCritical] = useState(false)
    useEffect(() => {
        if (startedAt === null || stopped) return
        const timer = setInterval(() => setNow(Date.now()), TICK_MS)
        return () => clearInterval(timer)
    }, [startedAt, stopped])
    const elapsed = stopped
        ? MAX_DURATION_MS + MAX_DURATION_OFFSET_MS
        : startedAt === null
          ? 0
          : Math.max(0, now - startedAt)
    const warn = warning(elapsed, stopped)
    useEffect(() => {
        setCritical(warn === 'ended')
        if (warn === null || warn === 'ended') return
        const flash = reducedMotion
            ? REDUCED_FLASH_MS
            : warn === 'warn'
              ? WARN_FLASH_MS
              : REALLY_WARN_FLASH_MS
        const timer = setInterval(() => setCritical(on => !on), flash)
        return () => clearInterval(timer)
    }, [warn, reducedMotion])
    return (
        <View style={styles.timer}>
            <View style={styles.dot(startedAt !== null && !stopped)} />
            <Text
                variant="body-sm/semibold"
                color={critical ? 'TEXT_FEEDBACK_CRITICAL' : 'TEXT_DEFAULT'}
                tabularNumbers
            >
                {cooldownText(Math.floor(elapsed / 1000))}
            </Text>
        </View>
    )
}

/**
 * VoiceMessageChat in VoiceMessageOverlay, laid over the composer's card: delete, the timer, the live waveform and
 * send. Send sits where the microphone is (SendLockButton).
 */
export function RecordingBar() {
    const session = useSession()
    const gesture = useSessionStore(voiceMessageStore, state => state.gesture)
    return (
        <View style={styles.bar}>
            <View style={styles.slot}>
                <IconButton
                    icon="TrashIcon"
                    variant={
                        gesture === VoiceGesture.CANCELLING
                            ? 'destructive'
                            : 'tertiary'
                    }
                    size="sm"
                    accessibilityLabel={t('voiceMessages.delete')}
                    onPress={() => {
                        triggerHaptic()
                        void finishRecording(session, true)
                    }}
                />
            </View>
            <RecordingTimer />
            <LiveWaveform />
            {/* The send button's own slot, as the composer draws it (SendButton). */}
            <ActionSlot>
                <SendLockButton />
            </ActionSlot>
        </View>
    )
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    return {
        // The card's own frame and row (Composer's `main`): items sit on its bottom line, so send lands on the
        // microphone.
        bar: {
            ...StyleSheet.absoluteFillObject,
            flexDirection: 'row',
            alignItems: 'flex-end',
            paddingVertical:
                mobile.CHAT_INPUT_FLOATING_CONTENT_PADDING_VERTICAL,
            gap: mobile.VOICE_MESSAGE_CHAT_GAP,
            paddingHorizontal:
                mobile.CHAT_INPUT_FLOATING_CONTENT_PADDING_HORIZONTAL,
            borderWidth: mobile.CHAT_INPUT_FLOATING_ACCESSORY_BORDER_WIDTH,
            borderRadius: mobile.CHAT_INPUT_FLOATING_BORDER_RADIUS,
            backgroundColor: theme.colors.MOBILE_CHATINPUT_BACKGROUND_DEFAULT,
            borderColor: theme.colors.MOBILE_CHATINPUT_BORDER_ACTIVE,
        },
        // A line as tall as the send button, its content centred on it.
        slot: {
            height: mobile.CHAT_INPUT_SEND_BUTTON_HEIGHT,
            justifyContent: 'center',
        },
        timer: {
            height: mobile.CHAT_INPUT_SEND_BUTTON_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.space.PX_4,
            marginLeft: mobile.VOICE_MESSAGE_DURATION_MARGIN_LEFT,
        },
        // The reference's dot style is not in the datamine: a small red circle, gone once stopped.
        dot: (recording: boolean) => ({
            width: theme.space.PX_8,
            height: theme.space.PX_8,
            borderRadius: theme.radii.round,
            backgroundColor: recording
                ? theme.colors.STATUS_DANGER
                : 'transparent',
        }),
        waveform: {
            flex: 1,
            height: mobile.CHAT_INPUT_SEND_BUTTON_HEIGHT,
            overflow: 'hidden',
            flexDirection: 'row',
            justifyContent: 'flex-end',
            alignItems: 'center',
        },
        waveBar: (height: number) => ({
            width: BAR_WIDTH,
            height,
            marginRight: BAR_GAP,
            borderRadius: BAR_WIDTH / 2,
            backgroundColor:
                theme.colors
                    .MOBILE_VOICE_MESSAGE_RECORDING_WAVEFORM_BAR_BACKGROUND,
        }),
    }
})
