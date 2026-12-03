import { MemberSearchSort } from '../../../../core/discord/memberSearch'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../../design/components/table/TableControlRows'
import { TableRowIcon } from '../../../../design/components/table/TableRow'
import { t } from '../../../../i18n'
import { FilterSheet, useFilters } from './FilterSheet'
import type { FilterStore } from './filterStore'

/** Whether a sort orders by when the account was made. */
export const byAccount = (sort: number) =>
    sort === MemberSearchSort.USER_ID_ASC ||
    sort === MemberSearchSort.USER_ID_DESC

/** The label of each sort: the date it orders by, and which end comes first. */
export function sortLabel(sort: number): string {
    const field = t(
        byAccount(sort)
            ? 'serverSettings.members.joinedDiscord'
            : 'serverSettings.members.memberSince',
    )
    return t(
        sort === MemberSearchSort.JOINED_AT_ASC ||
            sort === MemberSearchSort.USER_ID_ASC
            ? 'serverSettings.members.oldestFirst'
            : 'serverSettings.members.newestFirst',
        { field },
    )
}

const SORTS = [
    MemberSearchSort.JOINED_AT_DESC,
    MemberSearchSort.JOINED_AT_ASC,
    MemberSearchSort.USER_ID_DESC,
    MemberSearchSort.USER_ID_ASC,
]

/** Sort By: Member Since or Joined Discord, newest or oldest first. */
export function SortSheet({ store }: { store: FilterStore }) {
    const { sort } = useFilters(store)
    return (
        <FilterSheet title={t('serverSettings.members.sortBy')}>
            <TableRadioGroup
                hasIcons
                value={String(sort)}
                onChange={value =>
                    store.getState().update({ sort: Number(value) })
                }
            >
                {SORTS.map(value => (
                    <TableRadioRow
                        key={value}
                        value={String(value)}
                        label={sortLabel(value)}
                        icon={
                            <TableRowIcon
                                name={
                                    byAccount(value)
                                        ? 'NewUserIcon'
                                        : 'UserClockIcon'
                                }
                            />
                        }
                    />
                ))}
            </TableRadioGroup>
        </FilterSheet>
    )
}
