import { useState } from 'react'
import { useUnistyles } from 'react-native-unistyles'
import { IconButton } from '../../../../design/components/buttons/IconButton'
import { MonthGrid } from '../../../../design/components/inputs/MonthGrid'
import { Text } from '../../../../design/components/Text'
import {
    TableRow,
    TableRowIcon,
} from '../../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../../design/components/table/TableRowGroup'
import { t } from '../../../../i18n'
import { FilterSheet, useFilters } from './FilterSheet'
import type { TextVariant } from '../../../../design/tokens'
import type { FilterStore } from './filterStore'
import type { DayRange } from './filters'

/** The filters that take a range of days. */
export type DateField = 'memberSince' | 'joinedDiscord'

type Bound = keyof DayRange

/** A date as the filter chips and rows show it. */
export const dayLabel = (day: number | Date) =>
    new Date(day).toLocaleDateString(undefined, { dateStyle: 'medium' })

/** The chip's text of a range: "after X", "before Y" or both, as the message search's tags. */
export const rangeLabel = (title: string, { after, before }: DayRange) => {
    const parts = [
        after !== undefined && `${t('search.filter.after')} ${dayLabel(after)}`,
        before !== undefined &&
            `${t('search.filter.before')} ${dayLabel(before)}`,
    ].filter(Boolean)
    return parts.length ? `${title}: ${parts.join(', ')}` : title
}

const startOfDay = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

/** The range after `day` is picked for `bound`. A bound that would cross the other drops the other. */
function withDay(range: DayRange, bound: Bound, day: number): DayRange {
    const next = { ...range, [bound]: day }
    if (
        next.after !== undefined &&
        next.before !== undefined &&
        next.after >= next.before
    )
        return { [bound]: day }
    return next
}

/** A bound of the range: its date or Any, a clear button when set. Brand coloured while the calendar sets it. */
function BoundRow({
    label,
    value,
    editing,
    onPress,
    onClear,
}: {
    label: string
    value?: number
    editing: boolean
    onPress: () => void
    onClear: () => void
}) {
    const { theme } = useUnistyles()
    return (
        <TableRow
            icon={<TableRowIcon name="CalendarIcon" />}
            label={
                <Text
                    variant={
                        theme.modules.mobile
                            .TABLE_ROW_LABEL_TEXT_STYLE as TextVariant
                    }
                    color={
                        editing ? 'TEXT_BRAND' : 'MOBILE_TEXT_HEADING_PRIMARY'
                    }
                >
                    {label}
                </Text>
            }
            subLabel={
                value === undefined
                    ? t('serverSettings.members.anyDate')
                    : dayLabel(value)
            }
            accessibilityState={{ selected: editing }}
            trailing={
                value !== undefined && (
                    <IconButton
                        icon="XSmallIcon"
                        variant="icon-only"
                        size="sm"
                        accessibilityLabel={t('forum.filter.clear')}
                        onPress={onClear}
                    />
                )
            }
            onPress={onPress}
        />
    )
}

/**
 * Member since or Joined Discord as the message search's `after` and `before`, which together make a range. The
 * day tapped sets the bound being edited, After first, then Before. The range is shaded in the month.
 */
export function DateFilterSheet({
    store,
    field,
    title,
}: {
    store: FilterStore
    field: DateField
    title: string
}) {
    const range = useFilters(store)[field]
    const [bound, setBound] = useState<Bound>(
        range.after !== undefined && range.before === undefined
            ? 'before'
            : 'after',
    )
    const [month, setMonth] = useState(() => {
        const shown = new Date(range[bound] ?? Date.now())
        return new Date(shown.getFullYear(), shown.getMonth(), 1)
    })
    const set = (next: DayRange) => store.getState().update({ [field]: next })
    const pick = (date: Date) => {
        set(withDay(range, bound, startOfDay(date)))
        if (bound === 'after') setBound('before')
    }
    const clear = (cleared: Bound) => {
        set({ ...range, [cleared]: undefined })
        setBound(cleared)
    }
    const isSet = range.after !== undefined || range.before !== undefined
    return (
        <FilterSheet title={title} onClear={isSet ? () => set({}) : undefined}>
            <TableRowGroup>
                <BoundRow
                    label={t('serverSettings.members.after')}
                    value={range.after}
                    editing={bound === 'after'}
                    onPress={() => setBound('after')}
                    onClear={() => clear('after')}
                />
                <BoundRow
                    label={t('serverSettings.members.before')}
                    value={range.before}
                    editing={bound === 'before'}
                    onPress={() => setBound('before')}
                    onClear={() => clear('before')}
                />
            </TableRowGroup>
            <MonthGrid
                month={month}
                today={new Date()}
                range={{
                    from:
                        range.after === undefined
                            ? undefined
                            : new Date(range.after),
                    to:
                        range.before === undefined
                            ? undefined
                            : new Date(range.before),
                }}
                onMonth={setMonth}
                onPick={pick}
                dayLabel={dayLabel}
            />
        </FilterSheet>
    )
}
