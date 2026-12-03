import { useEffect, useState } from 'react'
import { GuildFeature } from '../../../core/discord/guild'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { hideActionSheet } from '../../../design/components/sheets/sheetStore'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../design/components/table/TableControlRows'
import { TableRowIcon } from '../../../design/components/table/TableRow'
import { t } from '../../../i18n'
import { fetchPruneCount, pruneMembers } from '../../../stores/memberSearch'
import { AlertBody } from '../../channelSettings/AlertBody'
import { showToast } from '../../toasts'
import type { Session } from '../../../core/session'
import type { Guild } from '../../../stores/guilds'

const log = logger('ServerSettings')

export const PRUNE_SHEET = 'server-settings-prune'
/** MembersPruneActionSheet's Last Seen choices, in days. */
const PRUNE_DAYS = [7, 30]

/** canPruneGuildMembers: only admins with PRUNE_REQUIRES_ADMIN, else Manage Server and Kick Members. */
export function canPrune(guild: Guild, userId: string, permissions: bigint) {
    if (guild.ownerId === userId) return true
    const has = (bit: bigint) => (permissions & bit) === bit
    return guild.features?.includes(GuildFeature.PRUNE_REQUIRES_ADMIN)
        ? has(Permission.ADMINISTRATOR)
        : has(Permission.MANAGE_GUILD | Permission.KICK_MEMBERS)
}

/** How many members `days` of inactivity would prune, undefined while counting. */
function usePruneCount(session: Session, guildId: string, days: number) {
    const [count, setCount] = useState<number>()
    useEffect(() => {
        let cancelled = false
        setCount(undefined)
        fetchPruneCount(session, guildId, days).then(
            pruned => !cancelled && setCount(pruned),
            error => log.warn('Could not count the members to prune', error),
        )
        return () => {
            cancelled = true
        }
    }, [session, guildId, days])
    return count
}

/**
 * MembersPruneActionSheet: Last Seen, how many it kicks, and Prune. Ours: the count is a GET instead of the gateway's
 * estimate, and the prune doesn't wait for its count.
 */
export function PruneSheet({ guildId }: { guildId: string }) {
    const session = useSession()
    const [days, setDays] = useState(PRUNE_DAYS[0] ?? 7)
    const count = usePruneCount(session, guildId, days)
    const prune = async () => {
        try {
            await pruneMembers(session, guildId, days)
            hideActionSheet(PRUNE_SHEET)
            showToast({
                key: PRUNE_SHEET,
                content: t('serverSettings.members.pruneStarted'),
            })
        } catch (error) {
            log.warn('Could not prune members', error)
            showToast({
                key: PRUNE_SHEET,
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        }
    }
    const values = { days: String(days), count: String(count ?? '') }
    return (
        <ActionSheet
            header={
                <BottomSheetTitleHeader
                    title={t('serverSettings.members.prune')}
                />
            }
        >
            <TableRadioGroup
                hasIcons
                title={t('serverSettings.members.lastSeen')}
                value={String(days)}
                onChange={value => setDays(Number(value))}
            >
                {PRUNE_DAYS.map(value => (
                    <TableRadioRow
                        key={value}
                        value={String(value)}
                        label={t('serverSettings.members.pruneDays', {
                            days: value,
                        })}
                        icon={<TableRowIcon name="ClockIcon" />}
                    />
                ))}
            </TableRadioGroup>
            <AlertBody
                textKey={
                    count === undefined
                        ? 'serverSettings.members.pruneCalculating'
                        : count === 1
                          ? 'serverSettings.members.pruneBody.one'
                          : 'serverSettings.members.pruneBody.other'
                }
                values={values}
            />
            <Button
                variant="destructive"
                text={t('serverSettings.members.pruneAction')}
                disabled={!count}
                onPress={prune}
                grow
            />
        </ActionSheet>
    )
}
