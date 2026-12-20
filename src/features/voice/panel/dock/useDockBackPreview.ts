import { useEffect, useRef } from 'react'
import { Easing, withSpring, withTiming } from 'react-native-reanimated'
import { useModalOpen } from '../../../../design/components/overlays/ModalStack'
import {
    dispatchBackPress,
    watchBackPreview,
} from '../../../../design/components/overlays/usePanelBackPreview'
import {
    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
    DOCK_MODE_SPRING,
    MODAL_SPRING,
} from '../../../../design/tokens/motion'
import { frameOf } from './useDockMotion'
import type { DockMotion } from './useDockMotion'

/** Share of the panel-to-dock distance travelled at a full-width Back swipe. */
const MAX_BACK_COLLAPSE = 0.25

function lerp(from: number, to: number, progress: number) {
    'worklet'
    return from + (to - from) * progress
}

/**
 * Animates the expanded voice panel partway toward its collapsed dock or PIP during an Android predictive Back
 * gesture, and hands off to `collapse` on commit or springs open on cancel. While `focused`, Back stays owned
 * over lower panels and unfocuses the video on commit without moving the outer card.
 */
export function useDockBackPreview(
    enabled: boolean,
    motion: DockMotion,
    { minimized, focused }: { minimized: boolean; focused: boolean },
) {
    const modalOpen = useModalOpen()
    const collapsed = useRef(false)
    const { geometry, height, width, offset, pip, resting } = motion
    const {
        width: screenWidth,
        height: screenHeight,
        collapsedHeight,
        restBottom,
    } = geometry
    const active = enabled && !modalOpen
    useEffect(() => {
        if (!active) return
        let previewing = false
        const previewable = !focused && screenWidth > 0
        const bounds = {
            width: screenWidth,
            height: screenHeight,
            collapsedHeight,
            restBottom,
        }
        const openFrame = frameOf(bounds, true)
        const dockFrame = frameOf(bounds, false)
        const restore = () => {
            previewing = false
            height.set(withSpring(openFrame.height, DOCK_MODE_SPRING))
            width.set(withSpring(openFrame.width, DOCK_MODE_SPRING))
            offset.set(withSpring(openFrame.offset, DOCK_MODE_SPRING))
            pip.set(withSpring(0, MODAL_SPRING))
        }
        const apply = (touchOffset: number) => {
            'worklet'
            if (!previewable) return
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
        }
        const unwatch = watchBackPreview(true, apply, frame => {
            if (!frame.finished) {
                previewing = previewable
                return
            }
            previewing = false
            if (frame.committed) {
                collapsed.current = false
                dispatchBackPress()
                if (collapsed.current) return
            }
            if (!focused) restore()
        })
        return () => {
            unwatch?.()
            if (previewing && !collapsed.current && resting.get() === 1)
                restore()
        }
    }, [
        active,
        collapsedHeight,
        focused,
        height,
        minimized,
        offset,
        pip,
        restBottom,
        resting,
        screenHeight,
        screenWidth,
        width,
    ])
    return () => {
        collapsed.current = true
    }
}
