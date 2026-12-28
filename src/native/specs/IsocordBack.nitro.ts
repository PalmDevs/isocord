import type { HybridObject } from 'react-native-nitro-modules'

export interface BackPreviewFrame {
    owner: string
    offset: number
    finished: boolean
    committed: boolean
}

/** AndroidX Back progress for the layers of the Back stack (backStack.ts, HybridIsocordBack.kt). */
export interface IsocordBack extends HybridObject<{ android: 'kotlin' }> {
    /** Gives Back to `owner`, or to the navigator when there is none. */
    setFrontLayer(owner: string | undefined): void
    setSheetScrollOverflow(reactTag: number, visible: boolean): void
    /** Gesture start and end frames, on the JS thread. */
    onBackPreview(listener: (frame: BackPreviewFrame) => void): () => void
    /** Start and progress frames. Set from a UI runtime worklet, called on the main thread. */
    setProgressListener(
        listener: ((frame: BackPreviewFrame) => void) | undefined,
    ): void
}
