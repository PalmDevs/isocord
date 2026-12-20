import { StyleSheet } from 'react-native-unistyles'
import { Emoji } from '../../design/components/Emoji'
import { Text } from '../../design/components/Text'
import {
    TableCheckboxRow,
    TableRadioGroup,
    TableRadioRow,
} from '../../design/components/table/TableControlRows'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import type { ReactNode } from 'react'
import type { TextVariant } from '../../design/tokens'
import type {
    OnboardingOption,
    OnboardingPrompt,
} from '../../stores/guildOnboarding'

/** optionImageEmoji: a custom emoji before an answer. */
const EMOJI_SIZE = 22

/** An answer's emoji, custom or Unicode. */
function OptionEmoji({ emoji }: { emoji: OnboardingOption['emoji'] }) {
    if (emoji?.id)
        return (
            <Emoji
                emoji={emoji}
                cdnSize={EMOJI_SIZE * 2}
                style={styles.emojiImage}
            />
        )
    if (emoji?.name) return <Text variant="body-lg/normal">{emoji.name}</Text>
    return null
}

const hasEmoji = (option: OnboardingOption) =>
    Boolean(option.emoji?.id || option.emoji?.name)

/** PromptTitle: a required prompt gets a red star. */
export function PromptTitle({
    prompt,
    variant = 'body-md/semibold',
}: {
    prompt: OnboardingPrompt
    /** The star's, with the title's line height. A smaller one cuts off the title's last line. */
    variant?: TextVariant
}) {
    return (
        <>
            {prompt.title}
            {prompt.required && (
                <Text variant={variant} color="TEXT_FEEDBACK_CRITICAL">
                    {' *'}
                </Text>
            )}
        </>
    )
}

/**
 * MultipleChoicePrompt and DropdownPrompt: one row per answer, radio rows for a single-select prompt that have more than a single option.
 * The reference puts a dropdown's answers in a sheet. Here they are listed like the others.
 */
export function PromptOptions({
    title,
    prompt,
    responses,
    onAnswer,
}: {
    title?: ReactNode
    prompt: OnboardingPrompt
    responses: readonly string[]
    onAnswer: (option: OnboardingOption, selected: boolean) => void
}) {
    const icons = prompt.options.some(hasEmoji)
    const icon = (option: OnboardingOption) =>
        hasEmoji(option) ? <OptionEmoji emoji={option.emoji} /> : undefined
    if (prompt.singleSelect && prompt.options.length > 1) {
        const picked = prompt.options.find(option =>
            responses.includes(option.id),
        )
        return (
            <TableRadioGroup
                title={title}
                hasIcons={icons}
                value={picked?.id ?? null}
                onChange={id => {
                    const option = prompt.options.find(o => o.id === id)
                    // Tapping the picked answer again drops it.
                    if (option) onAnswer(option, id !== picked?.id)
                }}
            >
                {prompt.options.map(option => (
                    <TableRadioRow
                        key={option.id}
                        value={option.id}
                        icon={icon(option)}
                        label={option.title}
                        subLabel={option.description || undefined}
                    />
                ))}
            </TableRadioGroup>
        )
    }
    return (
        <TableRowGroup title={title} hasIcons={icons}>
            {prompt.options.map(option => (
                <TableCheckboxRow
                    key={option.id}
                    icon={icon(option)}
                    label={option.title}
                    subLabel={option.description || undefined}
                    checked={responses.includes(option.id)}
                    onPress={checked => onAnswer(option, checked)}
                />
            ))}
        </TableRowGroup>
    )
}

const styles = StyleSheet.create({
    emojiImage: { width: EMOJI_SIZE, height: EMOJI_SIZE },
})
