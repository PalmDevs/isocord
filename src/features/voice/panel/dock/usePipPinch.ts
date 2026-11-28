import { useEffect } from 'react'
import { useWindowDimensions } from 'react-native'
import { usePinchGesture } from 'react-native-gesture-handler'
import { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useUnistyles } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import { useStore } from 'zustand'
import {
    setVoiceSetting,
    voiceSettingsStore,
} from '../../settings/voiceSettings'
import { STREAM_ASPECT_RATIO } from '../grid/StreamCard'
import { PIP_PADDING, PIP_WINDOW_OFFSET } from './dockConstants'
import type { SharedValue } from 'react-native-reanimated'
import type { PipSize } from './useDockMotion'

/** Default maximum preview height (dp) before pinch scaling. */
const PREVIEW_MAX_HEIGHT = 128
/** Minimum pinch scale: keeps the preview at least as wide as the controls. */
const MIN_PIP_SCALE = 1
/** Fallback maximum share of screen height when no PIP bounds are passed. */
const MAX_PIP_HEIGHT_RATIO = 0.5

const clamp = (value: number, min: number, max: number) => {
    'worklet'
    return Math.min(Math.max(value, min), max)
}

/** Returns the unscaled preview size (dp) for `buttonsWidth`, fitting within `maxWidth`. */
function basePreviewSize(
    buttonsWidth: number,
    stream: boolean,
    maxWidth: number,
): PipSize {
    if (buttonsWidth <= 0) return { width: 0, height: 0 }
    if (stream) {
        const desired = Math.max(
            buttonsWidth,
            Math.round(PREVIEW_MAX_HEIGHT * STREAM_ASPECT_RATIO),
        )
        if (desired <= maxWidth)
            return { width: desired, height: PREVIEW_MAX_HEIGHT }
        const width = Math.max(buttonsWidth, maxWidth)
        return {
            width,
            height: Math.min(
                PREVIEW_MAX_HEIGHT,
                Math.round(width / STREAM_ASPECT_RATIO),
            ),
        }
    }
    const height = Math.min(PREVIEW_MAX_HEIGHT, buttonsWidth)
    return {
        width: Math.max(buttonsWidth, Math.min(maxWidth, height)),
        height,
    }
}

/**
 * Computes the PIP video preview's size and a pinch-to-resize gesture (`VoicePanelPIP` `usePIPGesture` and
 * `VoicePanelPIPScaleCache`). Resizes only the preview while the buttons below keep their size.
 */
export function usePipPinch({
    enabled,
    stream,
    buttonsSize,
    maxSize,
    pipSize,
}: {
    enabled: boolean
    stream: boolean
    buttonsSize: PipSize
    maxSize?: PipSize
    pipSize?: SharedValue<PipSize>
}) {
    const { theme } = useUnistyles()
    const window = useWindowDimensions()
    const padding = theme.space[PIP_PADDING]
    const gap = theme.space.PX_4
    const maxWidth =
        (maxSize?.width ?? window.width - 2 * PIP_WINDOW_OFFSET) - 2 * padding
    const maxHeight =
        (maxSize?.height ?? Math.round(window.height * MAX_PIP_HEIGHT_RATIO)) -
        buttonsSize.height -
        gap -
        2 * padding
    const base = basePreviewSize(buttonsSize.width, stream, maxWidth)
    const maxScale =
        base.width > 0 && base.height > 0
            ? Math.max(
                  MIN_PIP_SCALE,
                  Math.min(maxWidth / base.width, maxHeight / base.height),
              )
            : MIN_PIP_SCALE
    const rawScale = useStore(voiceSettingsStore, state => state.pipScale)
    const storedScale =
        Number.isFinite(rawScale) && rawScale > 0 ? rawScale : MIN_PIP_SCALE
    const committedScale = clamp(storedScale, MIN_PIP_SCALE, maxScale)
    const scale = useSharedValue(storedScale)
    const pinchStart = useSharedValue(storedScale)
    const pinching = useSharedValue(false)
    useEffect(() => {
        if (!pinching.get()) scale.set(storedScale)
    }, [pinching, scale, storedScale])
    const commit = (value: number) => setVoiceSetting('pipScale', value)
    const gesture = usePinchGesture({
        enabled: enabled && base.width > 0,
        onActivate: () => {
            'worklet'
            pinching.set(true)
            pinchStart.set(clamp(scale.get(), MIN_PIP_SCALE, maxScale))
        },
        onUpdate: event => {
            'worklet'
            const next = clamp(
                pinchStart.get() * event.scale,
                MIN_PIP_SCALE,
                maxScale,
            )
            scale.set(next)
            if (pipSize) {
                const width = Math.round(base.width * next)
                const height = Math.round(base.height * next)
                pipSize.set({
                    width: Math.max(buttonsSize.width, width) + 2 * padding,
                    height: height + gap + buttonsSize.height + 2 * padding,
                })
            }
        },
        onDeactivate: () => {
            'worklet'
            pinching.set(false)
            scheduleOnRN(commit, clamp(scale.get(), MIN_PIP_SCALE, maxScale))
        },
        onFinalize: () => {
            'worklet'
            if (!pinching.get()) return
            pinching.set(false)
            scheduleOnRN(commit, clamp(scale.get(), MIN_PIP_SCALE, maxScale))
        },
    })
    const previewStyle = useAnimatedStyle(() => {
        const current = clamp(scale.get(), MIN_PIP_SCALE, maxScale)
        return {
            width: Math.round(base.width * current),
            height: Math.round(base.height * current),
        }
    })
    return {
        gesture,
        previewStyle,
        width: Math.round(base.width * committedScale),
        height: Math.round(base.height * committedScale),
    }
}
