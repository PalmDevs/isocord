import { GuildIcon } from '../../design/components/avatars/GuildIcon'
import { Button } from '../../design/components/buttons/Button'
import { PageScaffold } from '../../design/components/layout/PageScaffold'
import { Text } from '../../design/components/Text'
import { TableRow } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { PromptOptions, PromptTitle } from '../channelBrowser/PromptOptions'
import { MarkdownText } from '../chat/MarkdownText'
import type {
    OnboardingOption,
    OnboardingPrompt,
} from '../../stores/guildOnboarding'
import type { OnboardingStep } from './steps'

const ICON_SIZE = 64

/** TermsFieldList. */
function Rules({
    guildId,
    rules,
    onLeave,
}: {
    guildId: string
    rules: string[]
    onLeave: () => void
}) {
    return (
        <TableRowGroup accessibilityRole="list" hasIcons>
            {rules.map((rule, index) => (
                <TableRow
                    // biome-ignore lint/suspicious/noArrayIndexKey: rules never move, and two may be the same
                    key={index}
                    icon={
                        <Text
                            variant="body-md/medium"
                            color="TEXT_MUTED"
                            accessibilityLabel={t('onboarding.ruleNumber', {
                                number: index + 1,
                                total: rules.length,
                            })}
                        >
                            {`${index + 1}.`}
                        </Text>
                    }
                    label={
                        <MarkdownText
                            content={rule}
                            guildId={guildId}
                            onLeave={onLeave}
                        />
                    }
                />
            ))}
        </TableRowGroup>
    )
}

/** PromptFooter's label: what its button does to a question. */
function nextLabel(
    step: OnboardingStep,
    last: boolean,
    answered: boolean,
): string {
    if (step.kind === 'rules') return t('onboarding.agree')
    if (last) return t('onboarding.finish')
    return t(
        answered || step.prompt.required
            ? 'onboarding.next'
            : 'onboarding.skip',
    )
}

/** GuildOnboardingPrompts and RulesPrompt as one plain page a step, without the cover and the welcome around them. */
export function OnboardingStepPage({
    server,
    steps,
    index,
    responses,
    finishing,
    onAnswer,
    onNext,
    onLeave,
}: {
    server: { id: string; name: string; icon: string | null }
    steps: OnboardingStep[]
    index: number
    responses: readonly string[]
    finishing: boolean
    onAnswer: (
        prompt: OnboardingPrompt,
        option: OnboardingOption,
        selected: boolean,
    ) => void
    onNext: () => void
    /** A link in the rules leads elsewhere. */
    onLeave: () => void
}) {
    const step = steps[index]
    if (!step) return null
    const prompt = step.kind === 'prompt' ? step.prompt : undefined
    const answered =
        prompt?.options.some(option => responses.includes(option.id)) ?? false
    return (
        <PageScaffold
            icon={<GuildIcon guild={server} size={ICON_SIZE} />}
            title={
                prompt ? (
                    <PromptTitle
                        prompt={prompt}
                        variant="heading-xl/semibold"
                    />
                ) : (
                    t('onboarding.rules')
                )
            }
            description={
                prompt
                    ? t('onboarding.question', {
                          currentQuestion: index + 1,
                          questionCount: steps.filter(
                              ({ kind }) => kind === 'prompt',
                          ).length,
                      })
                    : server.name
            }
            footer={
                <Button
                    size="lg"
                    grow
                    text={nextLabel(step, index === steps.length - 1, answered)}
                    disabled={prompt?.required === true && !answered}
                    loading={finishing}
                    onPress={onNext}
                />
            }
        >
            {step.kind === 'prompt' ? (
                <PromptOptions
                    prompt={step.prompt}
                    responses={responses}
                    onAnswer={(option, selected) =>
                        onAnswer(step.prompt, option, selected)
                    }
                />
            ) : (
                <Rules
                    guildId={server.id}
                    rules={step.rules}
                    onLeave={onLeave}
                />
            )}
        </PageScaffold>
    )
}
