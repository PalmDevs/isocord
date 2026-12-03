import { LANGUAGES } from '../../../core/discord/languages'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../design/components/table/TableControlRows'
import {
    TableRow,
    TableRowTrailingText,
} from '../../../design/components/table/TableRow'
import { t } from '../../../i18n'

/** calculateLocaleOptions: every language but English, UK, by name. English, US is just English. */
const OPTIONS = LANGUAGES.filter(language => language.code !== 'en-GB')
    .map(language =>
        language.code === 'en-US'
            ? { ...language, name: t('serverSettings.community.english') }
            : language,
    )
    .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()))

const nameOf = (code?: string) =>
    OPTIONS.find(language => language.code === code)?.name ?? ''

/** Select a Primary Language: the languages as radios, the chosen one closing the sheet. */
function LanguageSheet({
    value,
    onChange,
}: {
    value?: string
    onChange: (code: string) => void
}) {
    const close = useCloseSheet()
    return (
        <ActionSheet
            scrollable
            header={
                <BottomSheetTitleHeader
                    title={t('serverSettings.community.selectLanguage')}
                />
            }
        >
            <TableRadioGroup
                value={value ?? null}
                onChange={code => {
                    onChange(code)
                    close()
                }}
            >
                {OPTIONS.map(language => (
                    <TableRadioRow
                        key={language.code}
                        value={language.code}
                        label={language.name}
                        subLabel={language.englishName}
                    />
                ))}
            </TableRadioGroup>
        </ActionSheet>
    )
}

/** GuildSettingsModalCommunity's Primary Language: the chosen language, a sheet to pick another. */
export function LanguageSelectRow({
    value,
    onChange,
}: {
    value?: string
    onChange: (code: string) => void
}) {
    return (
        <TableRow
            label={t('serverSettings.community.primaryLanguage')}
            subLabel={t('serverSettings.community.primaryLanguageHint')}
            trailing={<TableRowTrailingText text={nameOf(value)} />}
            arrow
            onPress={() =>
                openActionSheet(
                    'server-settings-language',
                    <LanguageSheet value={value} onChange={onChange} />,
                )
            }
        />
    )
}
