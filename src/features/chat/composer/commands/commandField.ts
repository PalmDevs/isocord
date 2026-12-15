import { Keyboard } from 'react-native'
import type { TextInputRef } from '../../../../design/components/inputs/TextInput'

/**
 * A pill's field, a React Native TextInput or the composer's native input (NativeOptionField). Offsets count the
 * typed text only, after any picked mention the native field shows before it.
 */
export interface CommandField {
    /** Focuses the field and brings up the system keyboard. */
    focus: () => void
    isFocused: () => boolean
    setSelection: (start: number, end: number) => void
    /** Hides the system keyboard for the emoji panel. A native field keeps its focus and cursor. */
    hideKeyboard: () => void
    /** Takes the focus and the system keyboard away, for an attachment option's file panel. */
    blur: () => void
    /** Lets the field unmount without hiding the keyboard, which the text field taking over keeps. */
    release: () => void
}

/** A TextInput as a pill's field. Keyboard.dismiss blurs it: React Native has no other way to hide the keyboard. */
export const textInputField = (input: TextInputRef): CommandField => ({
    focus: () => input.focus(),
    isFocused: () => input.isFocused(),
    setSelection: (start, end) => input.setSelection(start, end),
    hideKeyboard: () => Keyboard.dismiss(),
    blur: () => input.blur(),
    // A focused TextInput blurs itself as it unmounts, which hides the keyboard (ReactEditText.clearFocusAndMaybeRefocus).
    // The blur is the instance's, which React Native extends with its own methods too: this one does nothing.
    release: () => {
        input.blur = () => {}
    },
})
