import { useState } from 'react'
import { GuildFeature } from '../../../core/discord/guild'
import { Permission } from '../../../core/discord/permissions'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { OptionsGroup } from '../shared/OptionsGroup'
import { SaveScaffold } from '../shared/SaveScaffold'
import { useSaveGuild } from '../shared/useSaveGuild'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { MfaRequirementRow } from './MfaRequirementRow'
import { safetyChanges, safetyFormOf } from './safetyForm'
import { FILTER_OPTIONS, VERIFICATION_OPTIONS } from './safetyOptions'
import type { Guild } from '../../../stores/guilds'

function SafetyForm({ guild }: { guild: Guild }) {
    const [form, setForm] = useState(() => safetyFormOf(guild))
    const save = useSaveGuild(guild.id, safetyChanges(guild, form))
    const community = guild.features?.includes(GuildFeature.COMMUNITY) ?? false
    return (
        <SaveScaffold title={t('serverSettings.safetySetup')} save={save}>
            <TableRowGroup>
                <TableSwitchRow
                    label={t('serverSettings.safety.activityAlerts')}
                    value={form.alerts}
                    onValueChange={alerts => setForm({ ...form, alerts })}
                />
            </TableRowGroup>
            <MfaRequirementRow guild={guild} />
            <TableRowGroup>
                <TableSwitchRow
                    label={t('serverSettings.safety.pruneAdmins')}
                    subLabel={t('serverSettings.safety.pruneAdminsHint')}
                    value={form.pruneAdmins}
                    onValueChange={pruneAdmins =>
                        setForm({ ...form, pruneAdmins })
                    }
                />
            </TableRowGroup>
            <OptionsGroup
                title={t('serverSettings.overview.verification')}
                description={t('serverSettings.overview.verificationHint')}
                options={VERIFICATION_OPTIONS}
                community={community}
                value={form.verification}
                onChange={verification => setForm({ ...form, verification })}
            />
            <OptionsGroup
                title={t('serverSettings.overview.filters')}
                description={t('serverSettings.overview.filtersHint')}
                options={FILTER_OPTIONS}
                community={community}
                value={form.filter}
                onChange={filter => setForm({ ...form, filter })}
            />
        </SaveScaffold>
    )
}

/**
 * Safety Setup, the web's page: Activity Alerts, the 2FA requirement (GuildSettingsModalSecurity), the prune
 * restriction, then GuildSettingsModalModeration's verification level and content filter. Needs Manage Server.
 */
export function SafetyScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <SafetyForm guild={guild} />
}
