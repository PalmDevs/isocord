import { useNavigation, useRoute } from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { fieldErrors } from '../../core/api/auth'
import { useSession, useSessionStore } from '../../core/react'
import { ActivityIndicator } from '../../design/components/ActivityIndicator'
import { PageScaffold } from '../../design/components/layout/PageScaffold'
import { t } from '../../i18n'
import { waitForGuild } from '../../stores/guildActions'
import { guildOnboardingStore } from '../../stores/guildOnboarding'
import { guildsStore } from '../../stores/guilds'
import { showServer } from '../servers/showServer'
import { showToast } from '../toasts'
import { answerPrompt, finishOnboarding, loadOnboarding, stepsOf } from './flow'
import { OnboardingStepPage } from './OnboardingStepPage'
import { PreviewOnboarding } from './PreviewOnboarding'
import { useStepNavigation } from './useStepNavigation'
import type { OnboardingParams } from './flow'
import type { OnboardingStep } from './steps'

const NO_RESPONSES: string[] = []

/** The steps as they were when this screen got them: finishing them empties the list while it is still shown. */
function useSteps(guildId: string, onEmpty: () => void) {
    const session = useSession()
    const [steps, setSteps] = useState<OnboardingStep[] | undefined>(() => {
        const held = stepsOf(session, guildId)
        return held.length > 0 ? held : undefined
    })
    const missing = steps === undefined
    // biome-ignore lint/correctness/useExhaustiveDependencies: onEmpty only navigates
    useEffect(() => {
        if (!missing) return
        let cancelled = false
        void loadOnboarding(session, guildId).then(() => {
            if (cancelled) return
            const loaded = stepsOf(session, guildId)
            if (loaded.length > 0) setSteps(loaded)
            else onEmpty()
        })
        return () => {
            cancelled = true
        }
    }, [session, guildId, missing])
    return steps
}

function LiveOnboarding({ params }: { params: OnboardingParams }) {
    const { guildId, server } = params
    const session = useSession()
    const navigation = useNavigation()
    const { index, push, close } = useStepNavigation(params)
    const [finishing, setFinishing] = useState(false)
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const responses = useSessionStore(
        guildOnboardingStore,
        state => state.byGuild[guildId]?.responses ?? NO_RESPONSES,
    )
    const steps = useSteps(guildId, () => {
        close()
        showToast({ content: t('invite.somethingWrong') })
    })
    if (!steps)
        return (
            <PageScaffold centered>
                <ActivityIndicator />
            </PageScaffold>
        )
    const finish = async () => {
        setFinishing(true)
        try {
            await finishOnboarding(session, guildId, steps)
            // The rules let the user into a server that can't be previewed.
            if (!guild && (await waitForGuild(session, guildId)))
                showServer(session, navigation, guildId)
            else close()
        } catch (error) {
            setFinishing(false)
            showToast({
                variant: 'critical',
                content: fieldErrors(error)._ ?? t('invite.somethingWrong'),
            })
        }
    }
    const name = guild?.name ?? server?.name ?? ''
    const icon = guild ? guild.icon : (server?.icon ?? null)
    return (
        <OnboardingStepPage
            server={{ id: guildId, name, icon }}
            steps={steps}
            index={index}
            responses={responses}
            finishing={finishing}
            onAnswer={(prompt, option, selected) =>
                answerPrompt(session, guildId, prompt, option, selected)
            }
            onNext={index === steps.length - 1 ? () => void finish() : push}
            onLeave={close}
        />
    )
}

/** GuildOnboardingModal: one step of what a server asks of a new member. */
export function OnboardingScreen() {
    const params = useRoute().params as OnboardingParams
    return params.preview ? (
        <PreviewOnboarding params={params} preview={params.preview} />
    ) : (
        <LiveOnboarding params={params} />
    )
}
