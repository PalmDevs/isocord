import { ScrollView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Chip } from '../../../../design/components/buttons/Chip'
import { openActionSheet } from '../../../../design/components/sheets/sheetStore'
import { t } from '../../../../i18n'
import { DateFilterSheet, rangeLabel } from './DateFilterSheet'
import { useFilters } from './FilterSheet'
import { activeFilters } from './filters'
import { JoinMethodSheet } from './JoinMethodSheet'
import { joinSourceLabel } from './joinMethods'
import { RolesFilterSheet } from './RolesFilterSheet'
import { SignalsSheet } from './SignalsSheet'
import { SortSheet, sortLabel } from './SortSheet'
import type { ReactNode } from 'react'
import type { Guild } from '../../../../stores/guilds'
import type { FilterStore } from './filterStore'
import type { DayRange, JoinMethod } from './filters'

const SHEET_KEY = 'server-settings-member-filter'
const CHEVRON = 'ChevronSmallDownIcon'

const isSet = (range: DayRange) =>
    range.after !== undefined || range.before !== undefined

/** A label with how many values are picked. */
const counted = (label: string, count: number) =>
    count ? `${label} · ${count}` : label

const methodLabel = (method?: JoinMethod) =>
    !method
        ? t('serverSettings.members.joinMethod')
        : 'code' in method
          ? method.code
          : joinSourceLabel(method.source)

/** The sort and the filters of the members page, a sheet each, in a row that scrolls sideways. */
export function FilterChips({
    store,
    guild,
}: {
    store: FilterStore
    guild: Guild
}) {
    const filters = useFilters(store)
    const open = (node: ReactNode) => openActionSheet(SHEET_KEY, node)
    const memberSince = t('serverSettings.members.memberSince')
    const joinedDiscord = t('serverSettings.members.joinedDiscord')
    return (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.row}
            style={styles.scroll}
        >
            {activeFilters(filters) > 0 && (
                <Chip
                    icon="XSmallIcon"
                    label={t('serverSettings.members.clearAll')}
                    onPress={() => store.getState().clear()}
                />
            )}
            <Chip
                icon="ArrowsUpDownIcon"
                label={sortLabel(filters.sort)}
                trailingIcon={CHEVRON}
                onPress={() => open(<SortSheet store={store} />)}
            />
            <Chip
                icon="UserClockIcon"
                label={rangeLabel(memberSince, filters.memberSince)}
                selected={isSet(filters.memberSince)}
                trailingIcon={CHEVRON}
                onPress={() =>
                    open(
                        <DateFilterSheet
                            store={store}
                            field="memberSince"
                            title={memberSince}
                        />,
                    )
                }
            />
            <Chip
                icon="NewUserIcon"
                label={rangeLabel(joinedDiscord, filters.joinedDiscord)}
                selected={isSet(filters.joinedDiscord)}
                trailingIcon={CHEVRON}
                onPress={() =>
                    open(
                        <DateFilterSheet
                            store={store}
                            field="joinedDiscord"
                            title={joinedDiscord}
                        />,
                    )
                }
            />
            <Chip
                icon="LinkIcon"
                label={methodLabel(filters.joinMethod)}
                selected={filters.joinMethod !== undefined}
                trailingIcon={CHEVRON}
                onPress={() =>
                    open(<JoinMethodSheet store={store} guildId={guild.id} />)
                }
            />
            <Chip
                icon="ShieldUserIcon"
                label={counted(t('serverSettings.roles'), filters.roles.length)}
                selected={filters.roles.length > 0}
                trailingIcon={CHEVRON}
                onPress={() =>
                    open(<RolesFilterSheet store={store} guild={guild} />)
                }
            />
            <Chip
                icon="FlagIcon"
                label={counted(
                    t('serverSettings.members.signals'),
                    filters.signals.length,
                )}
                selected={filters.signals.length > 0}
                trailingIcon={CHEVRON}
                onPress={() => open(<SignalsSheet store={store} />)}
            />
        </ScrollView>
    )
}

const styles = StyleSheet.create(theme => ({
    // Bleeds to the page's edges so the chips scroll under them.
    scroll: { marginHorizontal: -theme.space.PX_16 },
    row: { gap: theme.space.PX_8, paddingHorizontal: theme.space.PX_16 },
}))
