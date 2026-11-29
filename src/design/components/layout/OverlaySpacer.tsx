import { View } from 'react-native'
import { useAnimatedStyle } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { useAnimatedOverlayInset, useOverlayInset } from './overlayInsets'

/**
 * Draws an empty view as tall as the overlays over the page's bottom, such as the voice dock. Pages put it at the end
 * of their scrolling content. Its height changes at once, under the opening overlay. A springing height laid out the
 * whole list on every frame.
 */
export function OverlaySpacer() {
    const inset = useOverlayInset()
    return <View style={styles.spacer(inset)} />
}

/** Returns a style that lifts a view anchored to the page's bottom above the overlays, following them as they move. */
export function useAboveOverlaysStyle() {
    const inset = useAnimatedOverlayInset()
    return useAnimatedStyle(() => ({
        transform: [{ translateY: -inset.get() }],
    }))
}

const styles = StyleSheet.create({
    spacer: (height: number) => ({ height }),
})
