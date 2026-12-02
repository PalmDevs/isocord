import { View } from 'react-native'
import {
    GestureDetector,
    usePanGesture,
    useSimultaneousGestures,
    useTapGesture,
} from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import { hslColor } from '../../colors'

/** SaturationValueColorPicker's selector. */
const SELECTOR_SIZE = 24
const SELECTOR_BORDER = 2
/** A pure hue: full saturation, half lightness. */
const FULL_SATURATION = 1
const HALF_LIGHTNESS = 0.5

const clamp = (value: number) => {
    'worklet'
    return Math.min(Math.max(value, 0), 1)
}

/**
 * SaturationValueColorPicker: saturation across, value down, over the hue. A touch moves the selector at once, so
 * the box takes the drag before the sheet does.
 */
export function SaturationValuePicker({
    hue,
    saturation,
    value,
    onChange,
}: {
    hue: number
    saturation: number
    value: number
    onChange: (saturation: number, value: number) => void
}) {
    const size = useSharedValue({ width: 0, height: 0 })
    const report = (x: number, y: number) => {
        'worklet'
        const { width, height } = size.get()
        if (width === 0 || height === 0) return
        scheduleOnRN(onChange, clamp(x / width), 1 - clamp(y / height))
    }
    const pan = usePanGesture({
        minDistance: 0,
        onActivate: event => report(event.x, event.y),
        onUpdate: event => report(event.x, event.y),
    })
    const tap = useTapGesture({
        onDeactivate: event => report(event.x, event.y),
    })
    const gesture = useSimultaneousGestures(pan, tap)
    return (
        <GestureDetector gesture={gesture}>
            <View
                onLayout={event => size.set(event.nativeEvent.layout)}
                style={styles.box(
                    hslColor(hue, FULL_SATURATION, HALF_LIGHTNESS),
                )}
            >
                <View style={[StyleSheet.absoluteFill, styles.whiteToHue]} />
                <View style={[StyleSheet.absoluteFill, styles.toBlack]} />
                <View
                    style={[
                        styles.selector,
                        {
                            left: `${saturation * 100}%`,
                            top: `${(1 - value) * 100}%`,
                        },
                    ]}
                />
            </View>
        </GestureDetector>
    )
}

const styles = StyleSheet.create(theme => ({
    box: (hue: string) => ({
        // Square, so it grows with the sheet's width.
        aspectRatio: 1,
        borderRadius: theme.radii.xs,
        backgroundColor: hue,
    }),
    // TODO: experimental_backgroundImage is experimental in RN 0.88
    whiteToHue: {
        borderRadius: theme.radii.xs,
        experimental_backgroundImage: `linear-gradient(to right, ${theme.colors.WHITE}, transparent)`,
    },
    toBlack: {
        borderRadius: theme.radii.xs,
        experimental_backgroundImage: `linear-gradient(transparent, ${theme.colors.BLACK})`,
    },
    selector: {
        position: 'absolute',
        width: SELECTOR_SIZE,
        height: SELECTOR_SIZE,
        marginLeft: -SELECTOR_SIZE / 2,
        marginTop: -SELECTOR_SIZE / 2,
        borderRadius: theme.radii.md,
        borderWidth: SELECTOR_BORDER,
        borderColor: theme.colors.WHITE,
    },
}))
