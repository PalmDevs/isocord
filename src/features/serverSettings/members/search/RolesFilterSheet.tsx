import { toggled } from '../../../../core/arrays'
import { MAX_QUERY_VALUES } from '../../../../core/discord/memberSearch'
import { t } from '../../../../i18n'
import { RoleTags } from '../../../userProfile/RoleTags'
import { sortRoles } from '../../roles/rolesOrder'
import { FilterSheet, useFilters } from './FilterSheet'
import { MatchControl } from './MatchControl'
import type { Guild } from '../../../../stores/guilds'
import type { FilterStore } from './filterStore'

/** Roles: the roles a member has, any or all of them, as toggled tags. The API takes up to MAX_QUERY_VALUES. */
export function RolesFilterSheet({
    store,
    guild,
}: {
    store: FilterStore
    guild: Guild
}) {
    const { roles, rolesMatch } = useFilters(store)
    const { update } = store.getState()
    const all = sortRoles(guild)
    const full = roles.length >= MAX_QUERY_VALUES
    return (
        <FilterSheet
            title={t('serverSettings.roles')}
            onClear={roles.length ? () => update({ roles: [] }) : undefined}
        >
            <MatchControl
                value={rolesMatch}
                onChange={rolesMatch => update({ rolesMatch })}
            />
            <RoleTags
                roles={all}
                label={t('serverSettings.roles')}
                selectedIds={roles}
                disabledIds={
                    full
                        ? all.flatMap(role =>
                              roles.includes(role.id) ? [] : [role.id],
                          )
                        : undefined
                }
                onToggle={id => update({ roles: toggled(roles, id) })}
            />
        </FilterSheet>
    )
}
