import { useEffect, useState } from 'react'
import { ScrollView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MonthGrid } from '../../../../design/components/inputs/MonthGrid'
import { Text } from '../../../../design/components/Text'
import {
    TableRow,
    TableRowIcon,
} from '../../../../design/components/table/TableRow'
import { t } from '../../../../i18n'
import { filterDateLabel, formatFilterDate, parseFilterDate } from '../query'
import type { PickerProps } from './FilterPicker'

/**
 * The reference's DatePicker for `on`, `before` and `after`, drawn in place of its modal so the keyboard stays up.
 * Today and yesterday (the reference's shortcuts), a month to pick a day from, or a date typed in the bar.
 */
export function DatePicker({ kind, query, onPick, submitRef }: PickerProps) {
    const today = new Date()
    const [month, setMonth] = useState(
        () => new Date(today.getFullYear(), today.getMonth(), 1),
    )
    const pick = (date: Date) =>
        onPick({
            kind,
            value: formatFilterDate(date),
            label: filterDateLabel(date),
        })
    const typed = parseFilterDate(query)

    useEffect(() => {
        submitRef.current = typed
            ? () =>
                  onPick({
                      kind,
                      value: formatFilterDate(typed),
                      label: filterDateLabel(typed),
                  })
            : null
        return () => {
            submitRef.current = null
        }
    }, [submitRef, typed, kind, onPick])

    const yesterday = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() - 1,
    )
    const shortcuts = [
        ...(typed
            ? [{ key: 'typed', label: filterDateLabel(typed), date: typed }]
            : []),
        { key: 'today', label: t('search.filter.today'), date: today },
        {
            key: 'yesterday',
            label: t('search.filter.yesterday'),
            date: yesterday,
        },
    ]

    return (
        <ScrollView
            keyboardShouldPersistTaps="always"
            contentContainerStyle={styles.content}
        >
            {shortcuts.map((shortcut, index) => (
                <TableRow
                    key={shortcut.key}
                    start={index === 0}
                    end={index === shortcuts.length - 1}
                    label={shortcut.label}
                    icon={<TableRowIcon name="CalendarIcon" />}
                    onPress={() => pick(shortcut.date)}
                />
            ))}
            <Text
                variant="text-xs/medium"
                color="TEXT_MUTED"
                style={styles.hint}
            >
                {t('search.filter.dateHint')}
            </Text>
            <MonthGrid
                month={month}
                today={today}
                onMonth={setMonth}
                onPick={pick}
                dayLabel={filterDateLabel}
            />
        </ScrollView>
    )
}

const styles = StyleSheet.create(theme => ({
    content: {
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: theme.space.PX_16,
    },
    hint: { paddingVertical: theme.space.PX_12 },
}))
