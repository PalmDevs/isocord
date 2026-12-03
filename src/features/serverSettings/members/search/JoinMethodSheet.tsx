import { logger } from '../../../../core/log'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../../design/components/table/TableControlRows'
import { TableRowIcon } from '../../../../design/components/table/TableRow'
import { t } from '../../../../i18n'
import { useGuildInvites } from '../../../../stores/guildInvites'
import { displayName } from '../../../../stores/users'
import { FilterSheet, useFilters } from './FilterSheet'
import {
    JOIN_SOURCE_ICONS,
    joinSourceLabel,
    OTHER_JOIN_SOURCES,
} from './joinMethods'
import type { FilterStore } from './filterStore'
import type { JoinMethod } from './filters'

const log = logger('ServerSettings')

/** The radio value of a join method. */
const radioValue = (method?: JoinMethod) =>
    !method
        ? null
        : 'code' in method
          ? `code:${method.code}`
          : `source:${method.source}`

const methodOf = (value: string): JoinMethod => {
    const [kind, rest = ''] = value.split(/:(.*)/)
    return kind === 'code' ? { code: rest } : { source: Number(rest) }
}

/** The server's invites. Empty while loading, or when the user can't list them. */
const useInvites = (guildId: string) =>
    useGuildInvites(guildId, {
        onError: error => log.warn('Could not load the invites', error),
    }) ?? []

/** Join Method: one of the server's invites, or another way in. Ours: one method at a time. */
export function JoinMethodSheet({
    store,
    guildId,
}: {
    store: FilterStore
    guildId: string
}) {
    const { joinMethod } = useFilters(store)
    const invites = useInvites(guildId)
    const { update } = store.getState()
    const pick = (value: string) => update({ joinMethod: methodOf(value) })
    return (
        <FilterSheet
            title={t('serverSettings.members.joinMethod')}
            onClear={
                joinMethod ? () => update({ joinMethod: undefined }) : undefined
            }
        >
            {invites.length > 0 && (
                <TableRadioGroup
                    hasIcons
                    title={t('serverSettings.invites')}
                    value={radioValue(joinMethod)}
                    onChange={pick}
                >
                    {invites.map(invite => (
                        <TableRadioRow
                            key={invite.code}
                            value={`code:${invite.code}`}
                            label={invite.code}
                            icon={<TableRowIcon name="LinkIcon" />}
                            subLabel={
                                invite.inviter && displayName(invite.inviter)
                            }
                        />
                    ))}
                </TableRadioGroup>
            )}
            <TableRadioGroup
                hasIcons
                title={t('serverSettings.members.otherJoinMethods')}
                value={radioValue(joinMethod)}
                onChange={pick}
            >
                {OTHER_JOIN_SOURCES.map(source => (
                    <TableRadioRow
                        key={source}
                        value={`source:${source}`}
                        label={joinSourceLabel(source)}
                        icon={
                            <TableRowIcon
                                name={JOIN_SOURCE_ICONS[source] ?? 'LinkIcon'}
                            />
                        }
                    />
                ))}
            </TableRadioGroup>
        </FilterSheet>
    )
}
