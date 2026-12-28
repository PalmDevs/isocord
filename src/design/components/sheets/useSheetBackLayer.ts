import { useCallback, useEffect } from 'react'
import {
    cancelAnimation,
    Extrapolation,
    interpolate,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated'
import {
    ANDROID_PREDICTIVE_BACK_INPUT_TIMING,
    SWIPE_RELEASE_TIMING,
} from '../../tokens/motion'
import { useBackLayer } from '../overlays/backStack'
import { useSheetStore } from './sheetStore'

const MIN_BACK_SCALE = 0.9

/** Puts a sheet on the Back stack while it has a `key`. Returns its scale, which shrinks with the finger. */
export function useSheetBackLayer(
    key: string | undefined,
    width: number,
    close: () => void,
) {
    const scale = useSharedValue(1)
    const active = key !== undefined && width > 0
    useEffect(() => {
        if (active) scale.set(1)
    }, [active, scale])
    // Keeps its identity: a new one ends the gesture.
    const onMove = useCallback(
        (touchOffset: number) => {
            'worklet'
            const nextScale = interpolate(
                Math.abs(touchOffset),
                [0, width],
                [1, MIN_BACK_SCALE],
                Extrapolation.CLAMP,
            )
            scale.set(
                withTiming(nextScale, ANDROID_PREDICTIVE_BACK_INPUT_TIMING),
            )
        },
        [scale, width],
    )
    useBackLayer(true, {
        level: 'modal',
        active,
        onBack: close,
        preview: {
            onMove,
            onEnd: committed => {
                const closing = useSheetStore
                    .getState()
                    .sheets.find(sheet => sheet.key === key)?.closing
                // ActionSheetStore: keep the release scale through the dismissal slide.
                if (committed && closing) cancelAnimation(scale)
                else scale.set(withTiming(1, SWIPE_RELEASE_TIMING))
            },
        },
    })
    return scale
}
