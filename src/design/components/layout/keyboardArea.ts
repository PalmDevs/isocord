import { useEffect, useId } from 'react'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import {
    makeMutable,
    useAnimatedReaction,
    useDerivedValue,
} from 'react-native-reanimated'
import { scheduleOnUI } from 'react-native-worklets'
import type { DerivedValue } from 'react-native-reanimated'

/** The room the composer on screen takes for the keyboard or its own panel, and that composer. */
const area = makeMutable({ owner: '', height: 0 })

/** Reports the room a composer takes under its input while it is `active`. */
export function useReportKeyboardArea(
    height: DerivedValue<number>,
    active: boolean,
): void {
    const owner = useId()
    useAnimatedReaction(
        () => (active ? height.get() : null),
        value => {
            if (value !== null) area.set({ owner, height: value })
        },
        [active, owner],
    )
    useEffect(() => {
        if (!active) return
        return () =>
            scheduleOnUI(() => {
                'worklet'
                // The next composer may have reported already.
                if (area.get().owner === owner)
                    area.set({ owner: '', height: 0 })
            })
    }, [active, owner])
}

/** Returns the height the keyboard takes from the screen's bottom, or the composer's panel in its place. */
export function useKeyboardHeight(): DerivedValue<number> {
    const keyboard = useReanimatedKeyboardAnimation()
    return useDerivedValue(() =>
        Math.max(-keyboard.height.get(), area.get().height),
    )
}
