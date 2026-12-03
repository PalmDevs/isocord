import { useState } from 'react'
import { SearchField } from '../../../design/components/inputs/SearchField'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { AlertBody } from '../../channelSettings/AlertBody'
import type { ReactNode } from 'react'

/** One permission of a list. */
export interface PermissionItem {
    /** The permission's name in `PERMISSION_BITS`. */
    name: string
    bit: bigint
    title: string
    description: string
}

/** A titled group of permissions. */
export interface PermissionSection {
    title?: string
    description?: string
    items: PermissionItem[]
}

/**
 * GuildSettingsRoleEditPermissions' search field and groups. `renderRow` draws each permission with its control:
 * a role's switch, or a channel override's three-way toggle.
 */
export function PermissionList({
    sections,
    renderRow,
}: {
    sections: PermissionSection[]
    renderRow: (item: PermissionItem) => ReactNode
}) {
    const [query, setQuery] = useState('')
    const needle = query.trim().toLowerCase()
    const shown = sections
        .map(section => ({
            ...section,
            items: section.items.filter(item =>
                item.title.toLowerCase().includes(needle),
            ),
        }))
        .filter(section => section.items.length > 0)
    return (
        <>
            <SearchField value={query} onChangeText={setQuery} />
            {shown.length === 0 && (
                <AlertBody
                    textKey="serverSettings.roles.noPermissions"
                    values={{ query }}
                />
            )}
            {shown.map(section => (
                <TableRowGroup
                    key={section.title ?? ''}
                    title={section.title}
                    description={section.description}
                >
                    {section.items.map(renderRow)}
                </TableRowGroup>
            ))}
        </>
    )
}
