import { useState } from 'react'
import { MfaLevel } from '../../../core/discord/guild'
import { logger } from '../../../core/log'
import { MfaCancelledError } from '../../../core/mfa'
import { useSession } from '../../../core/react'
import { Text } from '../../../design/components/Text'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { setGuildMfaLevel } from '../../../stores/guildActions'
import { systemSpans } from '../../chat/system/format'
import { showToast } from '../../toasts'
import type { Guild } from '../../../stores/guilds'

const log = logger('ServerSettings')

/**
 * GuildSettingsModalSecurity: Require 2FA for moderator actions. Applies at once, outside the page's Save, as
 * the reference's button does. Only the owner may change it.
 */
export function MfaRequirementRow({ guild }: { guild: Guild }) {
    const session = useSession()
    const [level, setLevel] = useState(guild.mfaLevel ?? MfaLevel.NONE)
    const [busy, setBusy] = useState(false)
    const change = async (on: boolean) => {
        setBusy(true)
        try {
            const result = await setGuildMfaLevel(
                session,
                guild.id,
                on ? MfaLevel.ELEVATED : MfaLevel.NONE,
            )
            setLevel(result.level)
        } catch (error) {
            if (error instanceof MfaCancelledError) return
            log.warn('Could not change the 2FA requirement', error)
            showToast({
                key: 'server-settings-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        } finally {
            setBusy(false)
        }
    }
    return (
        <TableRowGroup
            description={systemSpans({
                key: 'serverSettings.safety.mfaHint',
                values: {},
            }).map(span =>
                span.bold ? (
                    <Text
                        key={span.text}
                        variant="body-sm/semibold"
                        color="TEXT_SUBTLE"
                    >
                        {span.text}
                    </Text>
                ) : (
                    span.text
                ),
            )}
        >
            <TableSwitchRow
                label={t('serverSettings.safety.mfa')}
                value={level === MfaLevel.ELEVATED}
                disabled={busy || guild.ownerId !== session.userId}
                onValueChange={change}
            />
        </TableRowGroup>
    )
}
