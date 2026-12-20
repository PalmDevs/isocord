import { useEffect } from 'react'
import Animated, {
    interpolate,
    interpolateColor,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withSpring,
    withTiming,
} from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../core/react'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { MorphLayer } from '../../design/components/MorphLayer'
import { Icon } from '../../design/icons/Icon'
import { SPRING_STANDARD } from '../../design/tokens/motion'
import { t } from '../../i18n'
import { GESTURE_CHANGE, VoiceGesture } from './constants'
import { finishRecording } from './recording'
import { voiceMessageStore } from './store'

/**
 * The recording bar's send button, over the microphone. It follows the held finger up to the lock and turns into
 * the lock while a release locks. Locked, it settles back down as send. Our own: the reference grows LockPill.
 */
export function SendLockButton() {
    const session = useSession()
    const { theme } = useUnistyles()
    const gesture = useSessionStore(voiceMessageStore, state => state.gesture)
    const started = useSessionStore(
        voiceMessageStore,
        state => state.startedAt !== null,
    )
    const lift = useSessionStore(voiceMessageStore, state => state.lift)
    const locking = gesture === VoiceGesture.LOCKING
    const filled = gesture !== VoiceGesture.CANCELLING
    const morph = useSharedValue(0)
    const fill = useSharedValue(1)
    useEffect(() => {
        morph.set(withSpring(locking ? 1 : 0, SPRING_STANDARD))
        fill.set(withTiming(filled ? 1 : 0, GESTURE_CHANGE))
    }, [locking, filled, morph, fill])
    const lockHidden = useDerivedValue(() => 1 - morph.get())
    const square = theme.radii.sm
    const round = theme.modules.mobile.CHAT_INPUT_SEND_BUTTON_HEIGHT / 2
    const send = theme.colors.CHAT_INPUT_SEND_BUTTON_ACTIVE_BACKGROUND
    const lock =
        theme.colors.MOBILE_VOICE_MESSAGE_RECORDING_LOCK_BACKGROUND_ACTIVE
    const frame = useAnimatedStyle(() => ({
        borderRadius: interpolate(morph.get(), [0, 1], [square, round]),
        transform: [{ translateY: lift.get() }],
    }))
    const background = useAnimatedStyle(() => ({
        opacity: fill.get(),
        backgroundColor: interpolateColor(morph.get(), [0, 1], [send, lock]),
    }))
    return (
        <Animated.View style={[styles.frame, frame]}>
            <Animated.View style={[styles.fill, background]} />
            <RipplePressable
                accessibilityRole="button"
                accessibilityLabel={t('voiceMessages.send')}
                onPress={() => void finishRecording(session, false)}
                style={styles.fill}
            >
                <MorphLayer
                    hidden={morph}
                    shown={!locking}
                    style={styles.layer}
                >
                    <Icon
                        name={started ? 'SendMessageIcon' : 'MicrophoneIcon'}
                        style={styles.sendIcon(filled)}
                    />
                </MorphLayer>
                <MorphLayer
                    hidden={lockHidden}
                    shown={locking}
                    style={styles.layer}
                >
                    <Icon name="LockIcon" style={styles.lockIcon} />
                </MorphLayer>
            </RipplePressable>
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    const icon = {
        width: mobile.CHAT_INPUT_ACTION_ICON_PIXEL_SIZE,
        height: mobile.CHAT_INPUT_ACTION_ICON_PIXEL_SIZE,
    }
    return {
        // ChatInputActionButton: the send button's square, clipping its fill and ripple as it rounds.
        frame: {
            width: mobile.CHAT_INPUT_SEND_BUTTON_WIDTH,
            height: mobile.CHAT_INPUT_SEND_BUTTON_HEIGHT,
            overflow: 'hidden',
        },
        fill: StyleSheet.absoluteFillObject,
        layer: {
            ...StyleSheet.absoluteFillObject,
            alignItems: 'center',
            justifyContent: 'center',
        },
        // floatingSendButtonActive's icon while filled.
        sendIcon: (filled: boolean) => ({
            ...icon,
            tintColor: filled
                ? theme.colors.CHAT_INPUT_SEND_BUTTON_ICON_ACTIVE_TINT
                : theme.colors.CHAT_INPUT_ACTION_BUTTON_ICON_DEFAULT_TINT,
        }),
        // LockPill's locked icon.
        lockIcon: {
            ...icon,
            tintColor:
                theme.colors.MOBILE_VOICE_MESSAGE_RECORDING_LOCK_ICON_ACTIVE,
        },
    }
})
