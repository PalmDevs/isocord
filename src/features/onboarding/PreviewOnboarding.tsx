import { useState } from 'react'
import { useStore } from 'zustand'
import { withAnswer } from '../channelBrowser/onboarding'
import { showToast } from '../toasts'
import { OnboardingStepPage } from './OnboardingStepPage'
import { PREVIEW_SERVER, PREVIEW_STEPS, previewResponses } from './preview'
import { useStepNavigation } from './useStepNavigation'
import type { OnboardingParams } from './flow'
import type { PreviewKind } from './preview'

/** Stands in for the requests. */
const FINISH_MS = 800

/** The steps of the gallery's made-up server. */
export function PreviewOnboarding({
    params,
    preview,
}: {
    params: OnboardingParams
    preview: PreviewKind
}) {
    const { index, push, close } = useStepNavigation(params)
    const responses = useStore(previewResponses, state => state.responses)
    const [finishing, setFinishing] = useState(false)
    const steps = PREVIEW_STEPS[preview]
    const finish = () => {
        setFinishing(true)
        setTimeout(() => {
            close()
            showToast({
                key: 'onboarding-preview',
                content: 'Finished. Nothing was sent.',
            })
        }, FINISH_MS)
    }
    return (
        <OnboardingStepPage
            server={PREVIEW_SERVER}
            steps={steps}
            index={index}
            responses={responses}
            finishing={finishing}
            onAnswer={(prompt, option, selected) =>
                previewResponses.setState(state => ({
                    responses: withAnswer(
                        state.responses,
                        prompt,
                        option,
                        selected,
                    ),
                }))
            }
            onNext={index === steps.length - 1 ? finish : push}
            onLeave={close}
        />
    )
}
