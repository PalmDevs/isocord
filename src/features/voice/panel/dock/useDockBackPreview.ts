import { useCallback } from 'react'
import { Easing, withSpring, withTiming } from 'react-native-reanimated'
import {
    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
    DOCK_MODE_SPRING,
    MODAL_SPRING,
} from '../../../../design/tokens/motion'
import { frameOf } from './useDockMotion'
import type { BackPreview } from '../../../../design/components/overlays/backStack'
import type { DockMotion } from './useDockMotion'

/** Share of the panel-to-dock distance travelled at a full-width Back swipe. */
const MAX_BACK_COLLAPSE = 0.25

function lerp(from: number, to: number, progress: number) {
    'worklet'
    return from + (to - from) * progress
}

/**
 * Returns the Back preview of the expanded voice panel: it moves partway toward its collapsed dock or PIP, and
 * springs open again on cancel. A committed Back collapses it from there.
 */
export function useDockBackPreview(
    { geometry, height, width, offset, pip, resting }: DockMotion,
    minimized: boolean,
): BackPreview {
    const {
        width: screenWidth,
        height: screenHeight,
        collapsedHeight,
        restBottom,
    } = geometry
    // Keeps its identity: a new one ends the gesture.
    const onMove = useCallback(
        (touchOffset: number) => {
            'worklet'
            if (screenWidth <= 0) return
            const bounds = {
                width: screenWidth,
                height: screenHeight,
                collapsedHeight,
                restBottom,
            }
            const openFrame = frameOf(bounds, true)
            const dockFrame = frameOf(bounds, false)
            const ratio = Math.min(1, Math.abs(touchOffset) / screenWidth)
            const progress = Easing.out(Easing.cubic)(ratio) * MAX_BACK_COLLAPSE
            height.set(
                withTiming(
                    lerp(openFrame.height, dockFrame.height, progress),
                    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
                ),
            )
            width.set(
                withTiming(
                    lerp(openFrame.width, dockFrame.width, progress),
                    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
                ),
            )
            offset.set(
                withTiming(
                    lerp(openFrame.offset, dockFrame.offset, progress),
                    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
                ),
            )
            if (minimized) {
                pip.set(
                    withTiming(progress, ANDROID_PREDICTIVE_BACK_INPUT_TIMING),
                )
            }
        },
        [
            collapsedHeight,
            height,
            minimized,
            offset,
            pip,
            restBottom,
            screenHeight,
            screenWidth,
            width,
        ],
    )
    return {
        onMove,
        onEnd: committed => {
            // Collapsing already, by this Back or by something else meanwhile.
            if (committed || resting.get() !== 1) return
            const openFrame = frameOf(geometry, true)
            height.set(withSpring(openFrame.height, DOCK_MODE_SPRING))
            width.set(withSpring(openFrame.width, DOCK_MODE_SPRING))
            offset.set(withSpring(openFrame.offset, DOCK_MODE_SPRING))
            pip.set(withSpring(0, MODAL_SPRING))
        },
    }
}
