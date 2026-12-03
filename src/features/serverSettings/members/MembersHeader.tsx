import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useStore } from 'zustand'
import { SearchField } from '../../../design/components/inputs/SearchField'
import { Skeleton } from '../../../design/components/Skeleton'
import { TableRowGroupTitle } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { FilterChips } from './search/FilterChips'
import type { Guild } from '../../../stores/guilds'
import type { FilterStore } from './search/filterStore'

/** The search and the filter chips, pinned above the list. */
export function MembersSearch({
    store,
    guild,
}: {
    store: FilterStore
    guild: Guild
}) {
    const text = useStore(store, state => state.filters.text)
    return (
        <View style={styles.search}>
            <SearchField
                placeholder={t('serverSettings.members.searchHint')}
                value={text}
                onChangeText={value => store.getState().update({ text: value })}
            />
            <FilterChips store={store} guild={guild} />
        </View>
    )
}

/** How many members match, or why none show yet, as the list's title. */
export function MembersHeader({
    total,
    indexing,
    failed,
}: {
    total?: number
    indexing: boolean
    failed: boolean
}) {
    const status = indexing
        ? t('serverSettings.members.indexing')
        : failed
          ? t('serverSettings.members.loadFailed')
          : total === undefined
            ? undefined
            : t(
                  total === 1
                      ? 'servers.header.members.one'
                      : 'servers.header.members.other',
                  { count: total.toLocaleString() },
              )
    return status ? (
        <TableRowGroupTitle title={status} style={styles.count} />
    ) : (
        // The count's line while it loads, so the placeholders sit where the rows will.
        <View style={[styles.count, styles.countLoading]}>
            <Skeleton width="30%" height={14} radius={4} />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    // Half the page's gap: the chips belong to the search.
    search: {
        gap: theme.space.PX_6,
        paddingHorizontal: theme.space.PX_16,
        paddingTop: theme.space.PX_16,
    },
    // The count titles the list as a TableRowGroup's title does, apart from the chips above.
    count: { marginTop: theme.space.PX_16 },
    // TableRowGroupTitle's height and bottom margin.
    countLoading: {
        marginBottom: theme.space.PX_8,
        height: theme.text['text-md/medium'].lineHeight,
        justifyContent: 'center',
    },
}))
