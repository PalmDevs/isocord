import type { HybridObject } from 'react-native-nitro-modules'

/** Colours read from images (HybridIsocordImageColor.kt). */
export interface IsocordImageColor extends HybridObject<{ android: 'kotlin' }> {
    /** Returns the main colour of a server icon as `0xRRGGBB`. Undefined when it fails to load or has none. */
    iconColor(url: string): Promise<number | undefined>
}
