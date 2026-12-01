import { StackActions, useNavigation } from '@react-navigation/native'
import type { OnboardingParams } from './flow'

/** Moves between the steps, which are screens of their own. */
export function useStepNavigation(params: OnboardingParams) {
    const navigation = useNavigation()
    const index = params.step ?? 0
    return {
        index,
        /** Opens the next step. A second tap while it slides in does nothing. */
        push: () => {
            if (navigation.isFocused())
                navigation.dispatch(
                    StackActions.push('onboarding', {
                        ...params,
                        step: index + 1,
                    }),
                )
        },
        /** Closes every step. */
        close: () => navigation.dispatch(StackActions.pop(index + 1)),
    }
}
