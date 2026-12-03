import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { t } from '../../../i18n'
import { IconButton } from '../buttons/IconButton'
import { RipplePressable } from '../buttons/RipplePressable'
import { Text } from '../Text'

const DAYS_IN_WEEK = 7

/**
 * A month of days in weeks, with the month before and after a press away. Today is marked, or with `range` its ends,
 * and the days between them shaded.
 */
export function MonthGrid({
    month,
    today,
    range,
    onMonth,
    onPick,
    dayLabel,
}: {
    month: Date
    today: Date
    /** Picked ends of a range: the days strictly between them are shaded. */
    range?: { from?: Date; to?: Date }
    onMonth: (month: Date) => void
    onPick: (date: Date) => void
    /** The spoken name of a day. */
    dayLabel: (date: Date) => string
}) {
    const year = month.getFullYear()
    const index = month.getMonth()
    const days = new Date(year, index + 1, 0).getDate()
    const lead = month.getDay()
    const cells = [
        ...Array.from({ length: lead }, () => null),
        ...Array.from(
            { length: days },
            (_, day) => new Date(year, index, day + 1),
        ),
    ]
    const weekdays = Array.from({ length: DAYS_IN_WEEK }, (_, day) =>
        // 2023-01-01 was a Sunday.
        new Date(2023, 0, day + 1).toLocaleDateString(undefined, {
            weekday: 'narrow',
        }),
    )
    const isToday = (date: Date) => date.toDateString() === today.toDateString()
    const same = (a: Date, b?: Date) =>
        !!b && a.toDateString() === b.toDateString()
    const marked = (date: Date) =>
        range ? same(date, range.from) || same(date, range.to) : isToday(date)
    const between = (date: Date) =>
        !!range &&
        (range.from === undefined || date > range.from) &&
        (range.to === undefined || date < range.to) &&
        (range.from !== undefined || range.to !== undefined) &&
        !marked(date)

    return (
        <View style={styles.month}>
            <View style={styles.monthHeader}>
                <IconButton
                    icon="ChevronLargeLeftIcon"
                    variant="icon-only"
                    size="sm"
                    accessibilityLabel={t('search.filter.previousMonth')}
                    onPress={() => onMonth(new Date(year, index - 1, 1))}
                />
                <Text variant="text-md/semibold" color="TEXT_STRONG">
                    {month.toLocaleDateString(undefined, {
                        month: 'long',
                        year: 'numeric',
                    })}
                </Text>
                <IconButton
                    icon="ChevronLargeRightIcon"
                    variant="icon-only"
                    size="sm"
                    accessibilityLabel={t('search.filter.nextMonth')}
                    onPress={() => onMonth(new Date(year, index + 1, 1))}
                />
            </View>
            <View style={styles.grid}>
                {weekdays.map((weekday, day) => (
                    <Text
                        // biome-ignore lint/suspicious/noArrayIndexKey: narrow weekday names repeat (S, T)
                        key={day}
                        variant="text-xs/medium"
                        color="TEXT_MUTED"
                        style={styles.weekday}
                    >
                        {weekday}
                    </Text>
                ))}
                {cells.map((date, cell) =>
                    date ? (
                        <View key={date.getDate()} style={styles.cell}>
                            <RipplePressable
                                accessibilityRole="button"
                                accessibilityLabel={dayLabel(date)}
                                onPress={() => onPick(date)}
                                style={styles.day(marked(date), between(date))}
                            >
                                <Text
                                    variant="text-sm/medium"
                                    color={
                                        marked(date) ? 'WHITE' : 'TEXT_DEFAULT'
                                    }
                                >
                                    {date.getDate()}
                                </Text>
                            </RipplePressable>
                        </View>
                    ) : (
                        // biome-ignore lint/suspicious/noArrayIndexKey: the blanks before the 1st have no other key
                        <View key={`blank${cell}`} style={styles.cell} />
                    ),
                )}
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    month: {
        borderRadius: theme.modules.mobile.TABLE_ROW_BORDER_RADIUS,
        backgroundColor: theme.colors.CARD_MUTED_BG,
        padding: theme.space.PX_8,
        gap: theme.space.PX_12,
    },
    monthHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    weekday: {
        width: `${100 / DAYS_IN_WEEK}%`,
        textAlign: 'center',
        paddingVertical: theme.space.PX_4,
    },
    cell: { width: `${100 / DAYS_IN_WEEK}%`, aspectRatio: 1, padding: 2 },
    day: (marked: boolean, between: boolean) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radii.round,
        backgroundColor: marked
            ? theme.colors.BACKGROUND_BRAND
            : between
              ? theme.colors.BACKGROUND_MOD_NORMAL
              : undefined,
    }),
}))
