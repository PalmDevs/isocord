import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSession } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import { t } from '../../../i18n'
import { useGuildPermissions } from '../../../stores/permissions'
import { showToast } from '../../toasts'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { SELECTION_LIMIT } from './bulk/bulkActions'
import { SelectionBar } from './bulk/SelectionBar'
import { ListScaffold } from './ListScaffold'
import { MemberList } from './MemberList'
import { MemberListRow } from './MemberListRow'
import { MembersHeader, MembersSearch } from './MembersHeader'
import { canPrune, PRUNE_SHEET, PruneSheet } from './PruneSheet'
import { useFilters } from './search/FilterSheet'
import { createFilterStore } from './search/filterStore'
import { useMemberResults } from './search/useMemberResults'
import type { Guild } from '../../../stores/guilds'

/** How far down the list may be scrolled and still count as at its top, for the refresh. */
const TOP_THRESHOLD = 48

/** The picked members, up to SELECTION_LIMIT. */
function useSelection() {
    const [selected, setSelected] = useState<string[]>([])
    const toggle = (userId: string) => {
        if (selected.includes(userId))
            return setSelected(selected.filter(id => id !== userId))
        if (selected.length >= SELECTION_LIMIT)
            return showToast({
                key: 'server-settings-select-limit',
                content: t('serverSettings.members.selectLimit', {
                    count: SELECTION_LIMIT,
                }),
            })
        setSelected([...selected, userId])
    }
    return { selected, toggle, clear: () => setSelected([]) }
}

/**
 * GuildSettingsMembers as the web's member safety page: search, filters and sort, the matches a page at a time, a
 * bar of bulk actions while members are picked, and Prune. Refreshes itself while at its top.
 */
function MembersPage({ guild }: { guild: Guild }) {
    const session = useSession()
    const permissions = useGuildPermissions(guild.id)
    const [store] = useState(createFilterStore)
    const filters = useFilters(store)
    const { selected, toggle, clear } = useSelection()
    const [atTop, setAtTop] = useState(true)
    const results = useMemberResults(
        guild.id,
        filters,
        atTop && selected.length === 0,
    )
    const rows = results.page?.rows
    const done = (gone?: Set<string>) => {
        clear()
        if (gone) results.remove(gone)
        else results.refresh()
    }
    return (
        <ListScaffold
            title={t('serverSettings.members')}
            trailing={
                canPrune(guild, session.userId, permissions) && (
                    // A View: Button's own alignSelf would pin it to the top of the header row.
                    <View>
                        <Button
                            variant="critical-secondary"
                            size="sm"
                            text={t('serverSettings.members.pruneAction')}
                            onPress={() =>
                                openActionSheet(
                                    PRUNE_SHEET,
                                    <PruneSheet guildId={guild.id} />,
                                )
                            }
                        />
                    </View>
                )
            }
        >
            <MembersSearch store={store} guild={guild} />
            <MemberList
                data={rows ?? (results.failed ? [] : undefined)}
                keyOf={row => row.member.user?.id ?? ''}
                extraData={selected}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={[
                    styles.content,
                    selected.length > 0 && styles.underBar,
                ]}
                onScroll={event =>
                    setAtTop(event.nativeEvent.contentOffset.y < TOP_THRESHOLD)
                }
                hasMore={results.page ? !results.page.done : false}
                onEndReached={results.loadMore}
                header={
                    <MembersHeader
                        total={results.page?.total}
                        indexing={results.indexing}
                        failed={results.failed}
                    />
                }
                empty={t('members.noResults')}
                renderRow={(item, start, end) => {
                    const userId = item.member.user?.id ?? ''
                    return (
                        <MemberListRow
                            guildId={guild.id}
                            ownerId={guild.ownerId}
                            row={item}
                            sort={filters.sort}
                            selecting={selected.length > 0}
                            selected={selected.includes(userId)}
                            onToggle={toggle}
                            start={start}
                            end={end}
                        />
                    )
                }}
            />
            {selected.length > 0 && (
                <SelectionBar
                    guild={guild}
                    userIds={selected}
                    onDone={done}
                    onClear={clear}
                />
            )}
        </ListScaffold>
    )
}

/** The members page of the route's guild. */
export function MembersScreen() {
    const guild = useSettingsGuild()
    return guild && <MembersPage guild={guild} />
}

const styles = StyleSheet.create((theme, runtime) => ({
    // As ListScaffold's, without the gap: the rows make one card under the header. The count's margin spaces
    // it from the pinned search.
    content: {
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_32,
    },
    // Room for the selection bar.
    underBar: {
        paddingBottom: runtime.insets.bottom + theme.space.PX_32 * 3,
    },
}))
