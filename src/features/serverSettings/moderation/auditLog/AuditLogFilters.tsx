import { Avatar } from '../../../../design/components/avatars/Avatar'
import { openActionSheet } from '../../../../design/components/sheets/sheetStore'
import {
    TableRow,
    TableRowIcon,
    TableRowTrailingText,
} from '../../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../../design/components/table/TableRowGroup'
import { t } from '../../../../i18n'
import { ACTION_FILTERS, actionIcon } from './auditLogActions'
import { FilterSheet } from './FilterSheet'
import type { AuditLogFilter } from '../../../../stores/auditLog'
import type { User } from '../../../../stores/users'
import type { FilterOption } from './FilterSheet'

const SHEET_KEY = 'server-settings-audit-filter'
const AVATAR_SIZE = 24
/** The radio value of All Users and All Actions. */
const ALL = ''

/**
 * The reference's Search Filters row as two select rows, the user and the action, each opening a sheet of its
 * choices instead of the reference's filter screen.
 */
export function AuditLogFilters({
    filter,
    users,
    onChange,
}: {
    filter: AuditLogFilter
    /** Every user the log named so far: the user filter's choices. */
    users: User[]
    onChange: (filter: AuditLogFilter) => void
}) {
    const userOptions: FilterOption[] = [
        { value: ALL, label: t('serverSettings.auditLog.allUsers') },
        ...users.map(user => ({
            value: user.id,
            label: user.username,
            icon: <Avatar user={user} size={AVATAR_SIZE} />,
        })),
    ]
    const actionOptions: FilterOption[] = ACTION_FILTERS.map(item => ({
        value: item.action === null ? ALL : String(item.action),
        label: t(item.label),
        // AuditLogActionIcon's ALL target is a list.
        icon: (
            <TableRowIcon
                name={
                    item.action === null
                        ? 'ListBulletsIcon'
                        : actionIcon(item.action)
                }
            />
        ),
    }))
    const userValue = filter.userId ?? ALL
    const actionValue = filter.action === null ? ALL : String(filter.action)
    const labelOf = (options: FilterOption[], value: string) =>
        options.find(option => option.value === value)?.label ?? ''
    return (
        <TableRowGroup
            title={t('serverSettings.auditLog.searchFilters')}
            hasIcons
        >
            <TableRow
                icon={<TableRowIcon name="UserIcon" />}
                label={t('serverSettings.auditLog.filterUser')}
                trailing={
                    <TableRowTrailingText
                        text={labelOf(userOptions, userValue)}
                    />
                }
                arrow
                onPress={() =>
                    openActionSheet(
                        SHEET_KEY,
                        <FilterSheet
                            title={t('serverSettings.auditLog.filterUser')}
                            placeholder={t(
                                'serverSettings.auditLog.searchMembers',
                            )}
                            options={userOptions}
                            value={userValue}
                            onChange={value =>
                                onChange({ ...filter, userId: value || null })
                            }
                        />,
                    )
                }
            />
            <TableRow
                icon={<TableRowIcon name="ListBulletsIcon" />}
                label={t('serverSettings.auditLog.filterAction')}
                trailing={
                    <TableRowTrailingText
                        text={labelOf(actionOptions, actionValue)}
                    />
                }
                arrow
                onPress={() =>
                    openActionSheet(
                        SHEET_KEY,
                        <FilterSheet
                            title={t('serverSettings.auditLog.filterAction')}
                            placeholder={t(
                                'serverSettings.auditLog.searchActions',
                            )}
                            options={actionOptions}
                            value={actionValue}
                            onChange={value =>
                                onChange({
                                    ...filter,
                                    action: value ? Number(value) : null,
                                })
                            }
                        />,
                    )
                }
            />
        </TableRowGroup>
    )
}
