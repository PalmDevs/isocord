import type { HybridObject } from 'react-native-nitro-modules'

/** A hardware key pressed at the edge of a watched field. */
export interface FieldEdgeKey {
    /** The field's `nativeID`. */
    nativeId: string
    /** `backspace` in an empty field, `left` with the cursor at its start, `right` with it at its end. */
    key: string
}

/**
 * Hardware keys at the edges of text fields (HybridIsocordKeys.kt). React Native reports only the soft keyboard's
 * keys on Android, and a hardware arrow at a field's edge would move the focus by Android's own search.
 */
export interface IsocordKeys extends HybridObject<{ android: 'kotlin' }> {
    /**
     * Hears Backspace, Left and Right at the edge of the focused field whose `nativeID` starts with `prefix`, which
     * the field then does not get. Soft keyboard keys pass through.
     */
    onFieldEdgeKey(
        prefix: string,
        listener: (event: FieldEdgeKey) => void,
    ): () => void
}
