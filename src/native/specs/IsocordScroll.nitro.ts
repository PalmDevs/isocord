import type { HybridObject } from 'react-native-nitro-modules'

/** Stops scrolling in progress (HybridIsocordScroll.kt). */
export interface IsocordScroll extends HybridObject<{ android: 'kotlin' }> {
    /** Cancels flings and smooth scrolls in every list on screen. */
    halt(): void
}
