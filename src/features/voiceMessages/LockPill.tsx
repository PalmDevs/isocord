import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { useSessionStore } from '../../core/react'
import { Icon } from '../../design/icons/Icon'
import { GESTURE_CHANGE, LOCK_THRESHOLD, VoiceGesture } from './constants'
import { voiceMessageStore } from './store'
import type { SharedValue } from 'react-native-reanimated'

/** LockPill's height at rest. */
const HEIGHT = 68

/** LOCK_PILL_BOTTOM_OFFSET above the input, rising by INITIAL_SHIFT as the overlay appears. */
const BOTTOM_OFFSET = 32
const INITIAL_SHIFT = 8

/** LockPill's shadow. */
const ELEVATION = 12

/** The lock icon's top margin. */
const ICON_TOP = 12

/**
 * LockPill at rest: the lock above the microphone that a slide up reaches. Shown while a release sends, it fades as
 * the send button rises into its place and turns into the lock (SendLockButton).
 */
export function LockPill({ appear }: { appear: SharedValue<number> }) {
    const sending = useSessionStore(
        voiceMessageStore,
        state => state.gesture === VoiceGesture.SENDING,
    )
    const lift = useSessionStore(voiceMessageStore, state => state.lift)
    const shown = useSharedValue(1)
    useEffect(() => {
        shown.set(withTiming(sending ? 1 : 0, GESTURE_CHANGE))
    }, [sending, shown])
    const column = useAnimatedStyle(() => ({
        opacity: appear.get() * shown.get() * (1 + lift.get() / LOCK_THRESHOLD),
        transform: [{ translateY: INITIAL_SHIFT * (1 - appear.get()) }],
    }))
    return (
        <Animated.View pointerEvents="none" style={[styles.column, column]}>
            <View style={styles.pill}>
                <View style={styles.icon}>
                    <Icon
                        name="LockUnlockedIcon"
                        size="md"
                        color="MOBILE_VOICE_MESSAGE_RECORDING_LOCK_ICON_DEFAULT"
                    />
                </View>
                <View style={styles.chevron}>
                    <Icon
                        name="ChevronSmallUpIcon"
                        size="xs"
                        color="ICON_SUBTLE"
                    />
                </View>
            </View>
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    return {
        // Centred over the microphone: the card's border and padding, then half the room the pill leaves.
        column: {
            position: 'absolute',
            bottom: '100%',
            right:
                mobile.CHAT_INPUT_FLOATING_ACCESSORY_BORDER_WIDTH +
                mobile.CHAT_INPUT_FLOATING_CONTENT_PADDING_HORIZONTAL +
                (mobile.CHAT_INPUT_SEND_BUTTON_WIDTH -
                    mobile.VOICE_MESSAGE_RECORDING_LOCK_PILL_WIDTH) /
                    2,
            width: mobile.VOICE_MESSAGE_RECORDING_LOCK_PILL_WIDTH,
            alignItems: 'center',
            paddingBottom: BOTTOM_OFFSET - INITIAL_SHIFT,
            overflow: 'visible',
        },
        pill: {
            width: mobile.VOICE_MESSAGE_RECORDING_LOCK_PILL_WIDTH,
            height: HEIGHT,
            alignItems: 'center',
            borderRadius: theme.modules.button.BORDER_RADIUS,
            elevation: ELEVATION,
            backgroundColor:
                theme.colors
                    .MOBILE_VOICE_MESSAGE_RECORDING_LOCK_BACKGROUND_DEFAULT,
        },
        icon: { marginTop: ICON_TOP },
        chevron: { marginTop: theme.space.PX_8 },
    }
})
