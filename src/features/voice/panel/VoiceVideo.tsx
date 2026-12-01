import { useState } from 'react'
import Animated, { FadeIn } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { TIMING_FAST_MS } from '../../../design/tokens/motion'
import VideoView from '../../../native/IsocordVideoViewNativeComponent'
import type { ComponentProps } from 'react'

/** A video that shows sooner than this gets no spinner. A focused or PIP video is a new view, often ready at once. */
const SPINNER_DELAY_MS = 250

type VideoViewProps = ComponentProps<typeof VideoView>

/**
 * VoicePanelVideoRenderer: a video filling its parent, with a spinner over it until its first frame shows
 * (`loading`, cleared by the native view's `onReady`). Departure: the spinner waits a little, then fades in.
 */
export function VoiceVideo({
    context,
    userId,
    paused = false,
    connecting = false,
    ...props
}: Pick<VideoViewProps, 'mirror' | 'fit' | 'paused'> & {
    context: 'default' | 'stream'
    userId: string
    /** Its connection isn't up yet: only the spinner shows. */
    connecting?: boolean
}) {
    const key = videoKey(context, userId)
    // The video that showed a frame. Another user's video in the same view loads again.
    const [readyKey, setReadyKey] = useState<string | null>(null)
    // A reconnect mounts a new view, which is empty again.
    if (connecting && readyKey !== null) setReadyKey(null)
    const loading = connecting || readyKey !== key
    return (
        <>
            {!connecting && (
                <VideoView
                    {...props}
                    context={context}
                    userId={userId}
                    paused={paused}
                    onReady={({ nativeEvent }) =>
                        setReadyKey(
                            videoKey(nativeEvent.context, nativeEvent.userId),
                        )
                    }
                    style={styles.fill}
                />
            )}
            {/* A paused video is covered and draws nothing, so it would spin unseen. */}
            {loading && !paused && (
                <Animated.View
                    pointerEvents="none"
                    entering={FadeIn.delay(SPINNER_DELAY_MS).duration(
                        TIMING_FAST_MS,
                    )}
                    style={styles.spinner}
                >
                    <ActivityIndicator />
                </Animated.View>
            )}
        </>
    )
}

const videoKey = (context: string, userId: string) => `${context}:${userId}`

const styles = StyleSheet.create({
    fill: { ...StyleSheet.absoluteFillObject },
    spinner: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
    },
})
