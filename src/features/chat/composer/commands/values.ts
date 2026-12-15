import {
    CommandOptionType,
    MAX_SAFE_OPTION_INTEGER,
} from '../../../../core/discord/commands'
import { isSnowflake } from '../../../../core/discord/snowflake'
import { t } from '../../../../i18n'
import { hasValue } from './commandStore'
import type { CommandOption } from '../../../../stores/commandIndex'
import type { CommandDraft, OptionDraft } from './commandStore'

/** ApplicationCommandConstants.TRUE_OPTION_NAME and FALSE_OPTION_NAME: the choices of a boolean option. */
export const BOOLEAN_CHOICES = [
    { name: 'True', value: 'true' },
    { name: 'False', value: 'false' },
] as const

/** The choices an option offers in place of free text: its own, or true and false. */
export function fixedChoices(
    option: CommandOption,
): ReadonlyArray<{ name: string; value: string | number }> | undefined {
    if (option.type === CommandOptionType.BOOLEAN) return BOOLEAN_CHOICES
    return option.autocomplete ? undefined : option.choices
}

const isNumeric = (option: CommandOption) =>
    option.type === CommandOptionType.INTEGER ||
    option.type === CommandOptionType.NUMBER

/** The value sent for an option filled in with `value`, or undefined when it holds none that is valid. */
export function apiValue(
    option: CommandOption,
    value: OptionDraft | undefined,
): string | number | boolean | undefined {
    if (!value || !hasValue(value)) return undefined
    const { picked } = value
    const text = value.text.trim()
    if (picked && picked.kind !== 'choice') return picked.id
    const choice =
        picked ??
        fixedChoices(option)?.find(
            other => other.name.toLowerCase() === text.toLowerCase(),
        )
    if (option.type === CommandOptionType.BOOLEAN)
        return choice ? choice.value === 'true' : undefined
    if (choice) return choice.value
    if (fixedChoices(option)) return undefined
    switch (option.type) {
        case CommandOptionType.STRING:
            return text
        case CommandOptionType.INTEGER:
        case CommandOptionType.NUMBER: {
            const number = Number(text)
            return Number.isFinite(number) ? number : undefined
        }
        case CommandOptionType.USER:
        case CommandOptionType.ROLE:
        case CommandOptionType.CHANNEL:
        case CommandOptionType.MENTIONABLE:
            return isSnowflake(text) ? text : undefined
    }
}

/** validateNumericOptionRange. */
function rangeError(option: CommandOption, number: number): string | null {
    const min = option.min_value ?? -MAX_SAFE_OPTION_INTEGER
    const max = option.max_value ?? MAX_SAFE_OPTION_INTEGER
    if (number >= min && number <= max) return null
    if (option.min_value != null && option.max_value != null)
        return t('commands.error.numberBetween', { minimum: min, maximum: max })
    if (option.min_value != null)
        return t('commands.error.numberMin', { minimum: min })
    return t('commands.error.numberMax', { maximum: max })
}

/** The STRING validator's length rules. */
function lengthError(option: CommandOption, text: string): string | null {
    const { min_length: min, max_length: max } = option
    if (
        (min == null || text.length >= min) &&
        (max == null || text.length <= max)
    )
        return null
    if (min != null && max != null)
        return min === max
            ? t('commands.error.length', { value: min })
            : t('commands.error.lengthBetween', { minimum: min, maximum: max })
    if (min != null) return t('commands.error.lengthMin', { minimum: min })
    return t('commands.error.lengthMax', { maximum: max ?? 0 })
}

/** getValidationErrorText: what is wrong with a value that does not convert. */
function typeError(option: CommandOption): string {
    if (fixedChoices(option) && option.type !== CommandOptionType.BOOLEAN)
        return t('commands.error.choice')
    switch (option.type) {
        case CommandOptionType.BOOLEAN:
            return t('commands.error.boolean')
        case CommandOptionType.CHANNEL:
            return t('commands.error.channel')
        case CommandOptionType.INTEGER:
            return t('commands.error.integer')
        case CommandOptionType.NUMBER:
            return t('commands.error.number')
        case CommandOptionType.ROLE:
            return t('commands.error.role')
        case CommandOptionType.USER:
            return t('commands.error.user')
        case CommandOptionType.MENTIONABLE:
            return t('commands.error.mentionable')
        default:
            return t('commands.error.value')
    }
}

/**
 * A text option typed freely: sent through the message parser (ApplicationCommandOptionValueParser), so `:name:` and
 * `@name` go as markup.
 */
export const parsesAsMessage = (option: CommandOption) =>
    option.type === CommandOptionType.STRING &&
    !fixedChoices(option) &&
    !option.autocomplete

/** A text option's value as it is sent (serializeOptionText), whose length is the one checked. */
export type SentText = (text: string) => string

/** ApplicationCommandValidators: what is wrong with an option's value, or null when it is valid or empty. */
export function optionError(
    option: CommandOption,
    value: OptionDraft | undefined,
    sentText: SentText,
): string | null {
    if (!hasValue(value) || option.type === CommandOptionType.ATTACHMENT)
        return null
    const converted = apiValue(option, value)
    if (converted === undefined) return typeError(option)
    if (value?.picked) return null
    if (
        option.type === CommandOptionType.INTEGER &&
        !Number.isInteger(converted)
    )
        return t('commands.error.integer')
    if (isNumeric(option)) return rangeError(option, Number(converted))
    if (option.type === CommandOptionType.STRING)
        return lengthError(
            option,
            parsesAsMessage(option)
                ? sentText(String(converted))
                : String(converted),
        )
    return null
}

/**
 * What keeps an option from being sent (ApplicationCommandValidationUtils): a required one left empty, or an invalid
 * value. Null when there is nothing. `files` counts the files picked for an attachment option.
 */
export function optionProblem(
    option: CommandOption,
    value: OptionDraft | undefined,
    files: number,
    sentText: SentText,
): string | null {
    const empty =
        option.type === CommandOptionType.ATTACHMENT
            ? files === 0
            : !hasValue(value)
    if (option.required && empty) return t('commands.error.required')
    return optionError(option, value, sentText)
}

/** The first option of the command that keeps it from being sent, or undefined when it can be. */
export function firstProblem(
    draft: CommandDraft,
    files: (name: string) => number,
    sentText: SentText,
): CommandOption | undefined {
    return draft.command.options.find(
        option =>
            optionProblem(
                option,
                draft.values[option.name],
                files(option.name),
                sentText,
            ) !== null,
    )
}

/** Whether the command can be sent: every required option holds a valid value, and no option an invalid one. */
export const isComplete = (
    draft: CommandDraft,
    files: (name: string) => number,
    sentText: SentText,
): boolean => firstProblem(draft, files, sentText) === undefined
