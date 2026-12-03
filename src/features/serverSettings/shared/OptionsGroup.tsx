import { useUnistyles } from 'react-native-unistyles'
import { Text } from '../../../design/components/Text'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../design/components/table/TableControlRows'
import { t } from '../../../i18n'
import type { TextVariant } from '../../../design/tokens'
import type { MessageKey } from '../../../i18n'

/** A radio option of a server setting with a number value. */
export interface Option {
    value: number
    label: MessageKey
    description: MessageKey
    params?: Record<string, number>
    /** The label's colour, as the verification levels' (a raw colour). */
    color?: string
    /** generateVerificationLevelOptions: Community servers can't use it. */
    notForCommunity?: boolean
}

/** A radio group of `options`, with the Community-only restriction of the reference. */
export function OptionsGroup({
    title,
    description,
    options,
    community,
    value,
    onChange,
}: {
    title: string
    description: string
    options: Option[]
    community: boolean
    value: number
    onChange: (value: number) => void
}) {
    const { theme } = useUnistyles()
    return (
        <TableRadioGroup
            title={title}
            description={description}
            value={String(value)}
            onChange={next => onChange(Number(next))}
        >
            {options.map(option => {
                const disabled = community && option.notForCommunity === true
                return (
                    <TableRadioRow
                        key={option.value}
                        value={String(option.value)}
                        label={
                            option.color ? (
                                <Text
                                    variant={
                                        theme.modules.mobile
                                            .TABLE_ROW_LABEL_TEXT_STYLE as TextVariant
                                    }
                                    style={{ color: option.color }}
                                >
                                    {t(option.label)}
                                </Text>
                            ) : (
                                t(option.label)
                            )
                        }
                        subLabel={
                            disabled
                                ? t('serverSettings.overview.notForCommunity')
                                : t(option.description, option.params)
                        }
                        disabled={disabled}
                    />
                )
            })}
        </TableRadioGroup>
    )
}
