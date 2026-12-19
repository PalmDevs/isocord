import { useState } from 'react'
import { GuildFeature } from '../../../core/discord/guild'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { ButtonGroup } from '../../../design/components/buttons/ButtonGroup'
import {
    ActionSheet,
    ActionSheetFooter,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import {
    TableRadioGroup,
    TableRadioRow,
    TableSwitchRow,
} from '../../../design/components/table/TableControlRows'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { setGuildIncidentActions } from '../../../stores/guildActions'
import { showToast } from '../../toasts'
import { isPaused } from './incidents'
import type { MessageKey } from '../../../i18n'
import type { Guild } from '../../../stores/guilds'

const log = logger('ServerSettings')

/** getTimeframes: how long a pause lasts, in hours. */
const TIMEFRAMES = [1, 2, 4, 6, 12, 24]
/** DEFAULT_LOCKDOWN_DURATION, in hours. */
const DEFAULT_HOURS = 2

/** initialLockdownDurationHours: the last lockdown's length, else the default. */
const initialHours = (guild: Guild): number => {
    const last = guild.incidentsData?.lockdown_duration_hours
    return last != null && TIMEFRAMES.includes(last) ? last : DEFAULT_HOURS
}

/**
 * GuildIncidentActionsActionSheet: how long, then Pause Invites and Pause DMs, and Save. Ours: the durations are
 * radios here, not a second sheet. Invites disabled for good can't be paused. No beta tag.
 */
export function SecurityActionsSheet({ guild }: { guild: Guild }) {
    const session = useSession()
    const close = useCloseSheet()
    const invitesPaused = isPaused(guild.incidentsData?.invites_disabled_until)
    const dmsPaused = isPaused(guild.incidentsData?.dms_disabled_until)
    const disabled =
        guild.features?.includes(GuildFeature.INVITES_DISABLED) ?? false
    const [pauseInvites, setPauseInvites] = useState(invitesPaused)
    const [pauseDms, setPauseDms] = useState(dmsPaused)
    const startHours = initialHours(guild)
    const [hours, setHours] = useState(startHours)
    const [saving, setSaving] = useState(false)
    const changed =
        pauseInvites !== invitesPaused ||
        pauseDms !== dmsPaused ||
        hours !== startHours
    const save = async () => {
        setSaving(true)
        try {
            await setGuildIncidentActions(session, guild.id, {
                pauseInvites,
                pauseDms,
                hours,
            })
            close()
        } catch (error) {
            log.warn('Could not change the security actions', error)
            showToast({
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        } finally {
            setSaving(false)
        }
    }
    return (
        <ActionSheet
            scrollable
            header={
                <BottomSheetTitleHeader
                    title={t('serverSettings.security.title')}
                />
            }
            footer={
                <ActionSheetFooter>
                    <ButtonGroup>
                        <Button
                            text={t('settings.save')}
                            disabled={!changed}
                            loading={saving}
                            onPress={save}
                            grow
                        />
                    </ButtonGroup>
                </ActionSheetFooter>
            }
        >
            <TableRadioGroup
                title={t('serverSettings.security.selectTime')}
                value={String(hours)}
                onChange={value => setHours(Number(value))}
            >
                {TIMEFRAMES.map(value => (
                    <TableRadioRow
                        key={value}
                        value={String(value)}
                        label={t(
                            `serverSettings.security.hours.${value}` as MessageKey,
                        )}
                    />
                ))}
            </TableRadioGroup>
            <TableRowGroup>
                <TableSwitchRow
                    label={t('serverSettings.invites.pause')}
                    subLabel={t('serverSettings.security.pauseInvitesHint')}
                    value={pauseInvites || disabled}
                    onValueChange={setPauseInvites}
                    disabled={disabled}
                />
                {disabled && (
                    <TableRow
                        icon={<TableRowIcon name="WarningIcon" />}
                        label={t('serverSettings.security.invitesDisabled')}
                    />
                )}
            </TableRowGroup>
            <TableRowGroup>
                <TableSwitchRow
                    label={t('serverSettings.security.pauseDms')}
                    subLabel={t('serverSettings.security.pauseDmsHint')}
                    value={pauseDms}
                    onValueChange={setPauseDms}
                />
            </TableRowGroup>
        </ActionSheet>
    )
}
