import { useEffect, useRef } from 'react'
import { DeviceEventEmitter } from 'react-native'
import {
    makeMutable,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated'
import { scheduleOnUI } from 'react-native-worklets'
import IsocordBack from '../../../native/IsocordBack'
import {
    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
    SWIPE_RELEASE_TIMING,
} from '../../tokens/motion'
import type { SharedValue } from 'react-native-reanimated'
import type {
    BackPreviewFrame,
    IsocordBack as IsocordBackModule,
} from '../../../native/IsocordBack'

const DIRECT_PANEL_BACK_TRAVEL = 0
const MAX_PANEL_BACK_TRAVEL = 0.25
const HARDWARE_BACK_EVENT = 'hardwareBackPress'

const previewListeners = new Map<string, (frame: BackPreviewFrame) => void>()
let nextOwner = 0
let dispatchUsers = 0
let unsubscribe: (() => void) | undefined
/** UI thread handlers for Back progress by owner. Take the touch offset in dp. */
const touchHandlers = makeMutable<Record<string, (offset: number) => void>>({})

export function dispatchBackPress() {
    DeviceEventEmitter.emit(HARDWARE_BACK_EVENT)
}

/**
 * Watches Back for one owner. `onTouch` is a worklet that runs on the UI thread for start and progress frames.
 * `listener` gets the start and end frames on the JS thread.
 */
export function watchBackPreview(
    overlay: boolean,
    onTouch: (offset: number) => void,
    listener: (frame: BackPreviewFrame) => void,
) {
    const back = IsocordBack
    if (!back) return
    const owner = String(++nextOwner)
    previewListeners.set(owner, listener)
    touchHandlers.modify(handlers => {
        'worklet'
        return { ...handlers, [owner]: onTouch }
    })
    back.watch(owner, true, overlay)
    return () => {
        previewListeners.delete(owner)
        touchHandlers.modify(handlers => {
            'worklet'
            const { [owner]: _removed, ...rest } = handlers
            return rest
        })
        back.watch(owner, false, overlay)
    }
}

/** Sends progress frames straight to the UI thread handlers, past a busy JS thread. */
function listenToProgress(back: IsocordBackModule) {
    'worklet'
    back.setProgressListener(frame => {
        touchHandlers.get()[frame.owner]?.(frame.offset)
    })
}

/** Routes progress frames to the UI thread, and commits that arrive after the preview owner unmounts. */
export function usePanelBackEvents() {
    useEffect(() => {
        const back = IsocordBack
        if (!back) return
        if (dispatchUsers++ === 0) {
            scheduleOnUI(listenToProgress, back)
            unsubscribe = back.onBackPreview(frame => {
                const listener = previewListeners.get(frame.owner)
                if (listener) listener(frame)
                else if (frame.committed) dispatchBackPress()
            })
        }
        return () => {
            if (--dispatchUsers === 0) {
                back.setProgressListener(undefined)
                unsubscribe?.()
                unsubscribe = undefined
            }
        }
    }, [])
}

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

export function usePanelBackPreview(
    target: string | undefined,
    width: number,
    overlay = false,
) {
    const offset = useSharedValue(0)
    const layer = useSharedValue<string | undefined>(undefined)
    const committingTarget = useRef<string | undefined>(undefined)
    useEffect(() => {
        if (!target) return
        let previewing = false
        const restore = () => {
            previewing = false
            offset.set(withTiming(0, SWIPE_RELEASE_TIMING))
        }
        const unwatch = watchBackPreview(
            overlay,
            touchOffset => {
                'worklet'
                layer.set(target)
                offset.set(
                    withTiming(
                        panelBackOffset(touchOffset, width),
                        ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
                    ),
                )
            },
            frame => {
                if (!frame.finished) {
                    previewing = true
                    return
                }
                if (!frame.committed) {
                    restore()
                    return
                }
                committingTarget.current = target
                try {
                    // BackHandler: panel, composer and overlay priority in one dispatch.
                    dispatchBackPress()
                } finally {
                    committingTarget.current = undefined
                    restore()
                }
            },
        )
        return () => {
            unwatch?.()
            if (previewing) restore()
        }
    }, [layer, offset, overlay, target, width])
    const takeOffset = (panel: string, x: SharedValue<number>) => {
        if (committingTarget.current !== panel) return
        scheduleOnUI(() => {
            'worklet'
            x.set(x.get() + offset.get())
            offset.set(0)
        })
    }
    return { layer, offset, takeOffset }
}

export type PanelBackPreview = ReturnType<typeof usePanelBackPreview>

export function panelBackStyle(x: number, offset: number) {
    'worklet'
    return { transform: [{ translateX: x + offset }] }
}
