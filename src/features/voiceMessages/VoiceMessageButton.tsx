import { useEffect } from 'react'
import { useWindowDimensions } from 'react-native'
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler'
import { clamp, useSharedValue, withSpring } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import { useStore } from 'zustand'
import { Permission } from '../../core/discord/permissions'
import { useSession, useSessionStore } from '../../core/react'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { Tooltip } from '../../design/components/overlays/Tooltip'
import { Icon } from '../../design/icons/Icon'
import { SPRING_STANDARD } from '../../design/tokens/motion'
import { useScreenReaderEnabled } from '../../design/useScreenReaderEnabled'
import { t } from '../../i18n'
import { useChannelPermissions } from '../../stores/permissions'
import { chatGesturesStore } from '../../stores/settings/chatGestures'
import { LOCK_THRESHOLD, VoiceGesture } from './constants'
import {
    finishRecording,
    startRecording,
    triggerHaptic,
    voiceMessagesSupported,
} from './recording'
import { voiceMessageStore } from './store'

/** useVoiceMessageTooltip: "Hold to record" hides after this. */
const HINT_MS = 2000

/**
 * The hold gesture of VoiceMessageButton. Recording starts on touch down. Left of the chat's middle cancels, up by
 * LOCK_THRESHOLD locks, and the release does what the gesture shows. The send button follows the finger up to the
 * lock (`lift`) and springs back on release. A screen reader can't hold, so a press starts it locked instead, like
 * the reference's accessibility action.
 */
function useHoldToRecord(channelId: string, disabled: boolean) {
    const session = useSession()
    const screenReader = useScreenReaderEnabled()
    // cancelThresholdX for a chat as wide as the window.
    const cancelX = useWindowDimensions().width / 2
    const holding = useSharedValue(false)
    const shown = useSharedValue<VoiceGesture>(VoiceGesture.SENDING)
    const store = session.get(voiceMessageStore)
    const { lift } = store.getState()
    const press = () => void startRecording(session, channelId)
    // handleUpdateValue: each change ticks, once the overlay shows.
    const update = (gesture: VoiceGesture) => {
        if (store.getState().channelId !== channelId) return
        store.setState({ gesture })
        triggerHaptic()
    }
    // handleFinalize
    const release = () => {
        const { gesture, channelId: recording } = store.getState()
        if (recording !== channelId) return
        if (gesture !== VoiceGesture.LOCKING)
            return void finishRecording(
                session,
                gesture === VoiceGesture.CANCELLING,
            )
        store.setState({ gesture: VoiceGesture.LOCKED })
        triggerHaptic()
    }
    const gesture = usePanGesture({
        enabled: !disabled && !screenReader,
        minDistance: 0,
        // The Pressable inside keeps its ripple, and the card doesn't open the keyboard.
        cancelsJSResponder: false,
        onTouchesDown: event => {
            'worklet'
            if (event.numberOfTouches > 1 || holding.get()) return
            holding.set(true)
            shown.set(VoiceGesture.SENDING)
            lift.set(0)
            scheduleOnRN(press)
        },
        onUpdate: event => {
            'worklet'
            if (!holding.get()) return
            lift.set(clamp(event.translationY, -LOCK_THRESHOLD, 0))
            const next =
                event.absoluteX < cancelX
                    ? VoiceGesture.CANCELLING
                    : event.translationY <= -LOCK_THRESHOLD
                      ? VoiceGesture.LOCKING
                      : VoiceGesture.SENDING
            if (next === shown.get()) return
            shown.set(next)
            scheduleOnRN(update, next)
        },
        onFinalize: () => {
            'worklet'
            if (!holding.get()) return
            holding.set(false)
            lift.set(withSpring(0, SPRING_STANDARD))
            scheduleOnRN(release)
        },
    })
    const lockedPress = screenReader
        ? () => void startRecording(session, channelId, true)
        : undefined
    return { gesture, lockedPress }
}

/**
 * Returns whether the chat's composer may show the microphone: ChatInput's `canSendVoiceMessage` (a DM, or
 * SEND_VOICE_MESSAGES), on a device that records, unless the Chat settings turn it off.
 */
export function useVoiceMessagesAllowed(channelId: string): boolean {
    const shown = useStore(chatGesturesStore, state => state.voiceMessageButton)
    const permissions = useChannelPermissions(channelId)
    return (
        shown &&
        voiceMessagesSupported() &&
        (permissions & Permission.SEND_VOICE_MESSAGES) !== 0n
    )
}

/**
 * VoiceMessageButton: the microphone in the send button's place while there is nothing to send. Disabled by
 * slowmode. Leaving the chat, or the button going away, ends its recording unsent.
 */
export function VoiceMessageButton({
    channelId,
    disabled,
}: {
    channelId: string
    disabled: boolean
}) {
    const session = useSession()
    const { gesture, lockedPress } = useHoldToRecord(channelId, disabled)
    const hint = useSessionStore(
        voiceMessageStore,
        state => state.hintChannelId === channelId,
    )
    useEffect(() => {
        if (!hint) return
        const store = session.get(voiceMessageStore)
        const timer = setTimeout(
            () => store.setState({ hintChannelId: null }),
            HINT_MS,
        )
        return () => clearTimeout(timer)
    }, [hint, session])
    useEffect(
        () => () => {
            if (
                session.get(voiceMessageStore).getState().channelId ===
                channelId
            )
                void finishRecording(session, true)
        },
        [session, channelId],
    )
    return (
        <Tooltip label={t('voiceMessages.holdToRecord')} visible={hint}>
            <GestureDetector gesture={gesture}>
                <RipplePressable
                    accessibilityRole="button"
                    accessibilityLabel={t('voiceMessages.record')}
                    disabled={disabled}
                    onPress={lockedPress}
                    style={styles.button}
                >
                    <Icon name="MicrophoneIcon" style={styles.icon(disabled)} />
                </RipplePressable>
            </GestureDetector>
        </Tooltip>
    )
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    return {
        // ChatInputActionButton, inactive: the send button's square without its fill.
        button: {
            width: mobile.CHAT_INPUT_SEND_BUTTON_WIDTH,
            height: mobile.CHAT_INPUT_SEND_BUTTON_HEIGHT,
            borderRadius: theme.radii.sm,
            alignItems: 'center',
            justifyContent: 'center',
        },
        icon: (disabled: boolean) => ({
            width: mobile.CHAT_INPUT_ACTION_ICON_PIXEL_SIZE,
            height: mobile.CHAT_INPUT_ACTION_ICON_PIXEL_SIZE,
            tintColor: disabled
                ? theme.colors.ICON_MUTED
                : theme.colors.CHAT_INPUT_ACTION_BUTTON_ICON_DEFAULT_TINT,
        }),
    }
})
