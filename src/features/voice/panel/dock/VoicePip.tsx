import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { GestureDetector } from 'react-native-gesture-handler'
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../../../core/react'
import { Avatar } from '../../../../design/components/avatars/Avatar'
import { ICON_BUTTON_SIZES } from '../../../../design/components/buttons/iconButtonSizes'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Text } from '../../../../design/components/Text'
import { VOICE_SPEAKING_SPRING } from '../../../../design/tokens/motion'
import { t } from '../../../../i18n'
import VideoView from '../../../../native/IsocordVideoViewNativeComponent'
import { usersStore } from '../../../../stores/users'
import { useMirrorOwnCamera } from '../../cameras'
import { useCallChannelName } from '../../channelTitle'
import { CameraButton } from '../../controls/CameraButton'
import { DisconnectButton } from '../../controls/DisconnectButton'
import { MuteButton } from '../../controls/MuteButton'
import {
    PushToTalkButton,
    usePushToTalk,
} from '../../controls/PushToTalkButton'
import { rtcStore } from '../../rtc'
import { useShownVideo } from '../../useShownVideo'
import { PIP_PADDING } from './dockConstants'
import { usePipVideo } from './pipVideo'
import { usePipPinch } from './usePipPinch'
import type { ViewStyle } from 'react-native'
import type { AnimatedStyle, SharedValue } from 'react-native-reanimated'
import type { FocusTarget } from '../../rtc'
import type { PipSize } from './useDockMotion'

/** The last speaker's avatar. */
const AVATAR_SIZE = 32
/** The avatar's opacity once its user has stopped speaking. */
const SILENT_OPACITY = 0.5
/** Number of `md` buttons in the PIP controls row. */
const CONTROL_COUNT = 3

/**
 * VoicePanelPIP's contents: the preferred video preview, or `SpeakerPreview` when no video can be shown, over the
 * call's controls. The mute/PTT and camera buttons grow across the PIP width while disconnect stays square, and all
 * keep a fixed height while the video preview scales on pinch. The dock's card shrinks around them as it minimizes,
 * so they report their size. Tapping the preview calls `onPress`. The call overlay shows it too, with `active` true.
 */
export function VoicePip({
    channelId,
    active = true,
    pipSize,
    maxSize,
    onPress,
    onSize,
}: {
    channelId: string
    /** Whether the PIP is visible on screen: gates `VideoView` and its sink wants. */
    active?: boolean
    /** Shared PIP size updated on the UI thread during pinch resizing. */
    pipSize?: SharedValue<PipSize>
    /** Maximum width and height (dp) the PIP may occupy within its bounds. */
    maxSize?: PipSize
    onPress: () => void
    onSize?: (size: PipSize) => void
}) {
    const { theme } = useUnistyles()
    // Intrinsic controls width without `grow`, so stretching across a wide preview never widens `basePreviewSize`.
    const minButtonsWidth =
        CONTROL_COUNT * ICON_BUTTON_SIZES.md.height +
        (CONTROL_COUNT - 1) * theme.space.PX_4
    const [buttonsHeight, setButtonsHeight] = useState(
        ICON_BUTTON_SIZES.md.height,
    )
    const buttonsSize = { width: minButtonsWidth, height: buttonsHeight }
    const pushToTalk = usePushToTalk(channelId)
    const video = usePipVideo()
    const pinch = usePipPinch({
        enabled: active && video !== null,
        stream: video?.kind === 'stream',
        buttonsSize,
        maxSize,
        pipSize,
    })
    return (
        <GestureDetector gesture={pinch.gesture}>
            <View
                style={styles.pip}
                onLayout={event => {
                    const { width, height } = event.nativeEvent.layout
                    onSize?.({ width, height })
                }}
            >
                {video ? (
                    <VideoPreview
                        target={video}
                        width={pinch.width}
                        height={pinch.height}
                        previewStyle={pinch.previewStyle}
                        active={active}
                        onPress={onPress}
                    />
                ) : (
                    <SpeakerPreview
                        channelId={channelId}
                        width={buttonsSize.width}
                        onPress={onPress}
                    />
                )}
                <View
                    style={styles.buttons}
                    onLayout={event => {
                        const { height } = event.nativeEvent.layout
                        setButtonsHeight(current =>
                            current === height ? current : height,
                        )
                    }}
                >
                    {pushToTalk ? (
                        <PushToTalkButton compact grow />
                    ) : (
                        <MuteButton channelId={channelId} grow />
                    )}
                    <CameraButton grow />
                    <DisconnectButton />
                </View>
            </View>
        </GestureDetector>
    )
}

/**
 * The PIP's fallback preview: the last speaker's avatar and the channel's name. Tapping it expands the panel.
 */
function SpeakerPreview({
    channelId,
    width,
    onPress,
}: {
    channelId: string
    width: number
    onPress: () => void
}) {
    const channelName = useCallChannelName(channelId)
    return (
        <RipplePressable
            accessibilityRole="button"
            accessibilityLabel={t('voice.expand')}
            onPress={onPress}
            style={styles.info(width)}
        >
            <SpeakerAvatar />
            <Text variant="text-sm/semibold" lineClamp={1} style={styles.name}>
                {channelName}
            </Text>
        </RipplePressable>
    )
}

/**
 * The PIP's video preview: a camera or watched Go Live stream (`VoicePanelPIPContent`), sized by `previewStyle`.
 * Requests sink wants only while `active` and sized.
 */
function VideoPreview({
    target,
    width,
    height,
    previewStyle,
    active,
    onPress,
}: {
    target: FocusTarget
    width: number
    height: number
    previewStyle: AnimatedStyle<ViewStyle>
    active: boolean
    onPress: () => void
}) {
    const session = useSession()
    const mirrorOwn = useMirrorOwnCamera()
    const stream = target.kind === 'stream'
    const ownCamera = !stream && target.userId === session.userId
    useShownVideo({
        context: stream ? 'stream' : 'default',
        userId: target.userId,
        shown: active && width > 0 && (stream || !ownCamera),
        width,
        height,
    })
    return (
        <Animated.View style={[styles.preview(stream), previewStyle]}>
            {active && width > 0 && (
                <VideoView
                    context={stream ? 'stream' : 'default'}
                    userId={target.userId}
                    mirror={ownCamera && mirrorOwn}
                    fit={stream ? 'contain' : 'cover'}
                    style={styles.fill}
                />
            )}
            <RipplePressable
                accessibilityRole="button"
                accessibilityLabel={t('voice.expand')}
                onPress={onPress}
                style={styles.fill}
            />
        </Animated.View>
    )
}

/**
 * VoicePanelPIPContent's User: the last user who spoke, or us before anyone has. Full opacity while they speak,
 * dimmed after.
 */
function SpeakerAvatar() {
    const session = useSession()
    const userId = useSessionStore(
        rtcStore,
        state => state.lastSpeaker ?? session.userId,
    )
    const speaking = useSessionStore(rtcStore, state =>
        state.speaking.includes(userId),
    )
    const user = useSessionStore(usersStore, state => state.users[userId])
    const opacity = useSharedValue(speaking ? 1 : SILENT_OPACITY)
    useEffect(() => {
        opacity.set(
            withSpring(speaking ? 1 : SILENT_OPACITY, VOICE_SPEAKING_SPRING),
        )
    }, [opacity, speaking])
    const style = useAnimatedStyle(() => ({ opacity: opacity.get() }))
    return (
        <Animated.View style={style}>
            <Avatar
                user={user ?? { id: userId, avatar: null }}
                size={AVATAR_SIZE}
            />
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => ({
    pip: {
        alignItems: 'center',
        gap: theme.space.PX_4,
        padding: theme.space[PIP_PADDING],
    },
    info: (width: number) => ({
        width,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        padding: theme.space.PX_4,
        borderRadius: theme.modules.button.BORDER_RADIUS,
    }),
    preview: (stream: boolean) => ({
        overflow: 'hidden',
        borderRadius: theme.modules.button.BORDER_RADIUS,
        backgroundColor: stream
            ? theme.colors.BLACK
            : theme.colors.VOICE_VIDEO_VIDEO_TILE_BACKGROUND,
    }),
    fill: { ...StyleSheet.absoluteFillObject },
    name: { flexShrink: 1 },
    buttons: {
        flexDirection: 'row',
        alignSelf: 'stretch',
        gap: theme.space.PX_4,
    },
}))
