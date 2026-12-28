import { useCallback } from 'react'
import { useSharedValue, withTiming } from 'react-native-reanimated'
import { scheduleOnUI } from 'react-native-worklets'
import {
    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
    SWIPE_RELEASE_TIMING,
} from '../../tokens/motion'
import { useBackLayer } from './backStack'
import type { SharedValue } from 'react-native-reanimated'

const DIRECT_PANEL_BACK_TRAVEL = 0
const MAX_PANEL_BACK_TRAVEL = 0.25

function panelBackOffset(touchOffset: number, width: number) {
    'worklet'
    if (width <= 0) return 0
    // ChannelScreenAnimatedFrame: the closed panel sits at maxWidth.
    const distance = Math.abs(touchOffset)
    const travel = distance / width
    if (travel <= DIRECT_PANEL_BACK_TRAVEL) return distance

    const remaining =
        (Math.min(1, travel) - DIRECT_PANEL_BACK_TRAVEL) /
        (1 - DIRECT_PANEL_BACK_TRAVEL)
    const position =
        DIRECT_PANEL_BACK_TRAVEL +
        (MAX_PANEL_BACK_TRAVEL - DIRECT_PANEL_BACK_TRAVEL) *
            ANDROID_PREDICTIVE_BACK_INPUT_TIMING.easing(remaining)
    return position * width
}

/** How far a Back gesture has moved a panel, and which one. Shared by the panels of one host. */
export interface PanelBackPreview {
    layer: SharedValue<string | undefined>
    offset: SharedValue<number>
}

export function usePanelBackPreview(): PanelBackPreview {
    const offset = useSharedValue(0)
    const layer = useSharedValue<string | undefined>(undefined)
    return { layer, offset }
}

/** Puts a sliding panel on the Back stack. Back moves it with the finger, then closes it from there. */
export function usePanelBackLayer(
    panel: string,
    open: boolean,
    {
        preview: { layer, offset },
        width,
        x,
        close,
        active,
        previewed = true,
    }: {
        preview: PanelBackPreview
        width: number
        /** The panel's position, which takes over the previewed offset. */
        x: SharedValue<number> | undefined
        close: () => void
        active: boolean
        /** False while there is nothing on screen to move. */
        previewed?: boolean
    },
): void {
    // Keeps its identity: a new one ends the gesture.
    const onMove = useCallback(
        (touchOffset: number) => {
            'worklet'
            layer.set(panel)
            offset.set(
                withTiming(
                    panelBackOffset(touchOffset, width),
                    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
                ),
            )
        },
        [layer, offset, panel, width],
    )
    const takeOffset = () => {
        if (!x) return
        scheduleOnUI(() => {
            'worklet'
            if (layer.get() !== panel) return
            x.set(x.get() + offset.get())
            offset.set(0)
        })
    }
    useBackLayer(open, {
        active,
        onBack: () => {
            takeOffset()
            close()
        },
        preview: {
            onMove: previewed ? onMove : undefined,
            onEnd: () => offset.set(withTiming(0, SWIPE_RELEASE_TIMING)),
        },
    })
}

export function panelBackStyle(x: number, offset: number) {
    'worklet'
    return { transform: [{ translateX: x + offset }] }
}
