import { useEffect, useState } from 'react'
import { GuildProfileVisibility } from '../../../core/discord/guildSettings'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import {
    fetchGuildProfileVisibility,
    setGuildProfileVisibility,
} from '../../../stores/guildProfile'
import { showToast } from '../../toasts'

const log = logger('ServerSettings')

/**
 * Whether the server's profile is private (GuildProfileVisibility RESTRICTED). Ours: the reference's mobile
 * settings have no switch for it, the API is setGuildProfileVisibility. Applies at once, outside the page's Save.
 */
export function PrivateProfileRow({ guildId }: { guildId: string }) {
    const session = useSession()
    const [visibility, setVisibility] = useState<number>()
    useEffect(() => {
        fetchGuildProfileVisibility(session, guildId)
            .then(setVisibility)
            .catch(error => log.warn('Could not fetch the profile', error))
    }, [session, guildId])
    const change = async (restricted: boolean) => {
        const previous = visibility
        const next = restricted
            ? GuildProfileVisibility.RESTRICTED
            : GuildProfileVisibility.PUBLIC
        setVisibility(next)
        try {
            await setGuildProfileVisibility(session, guildId, next)
        } catch (error) {
            log.warn('Could not change the profile visibility', error)
            setVisibility(previous)
            showToast({
                key: 'server-settings-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        }
    }
    return (
        <TableRowGroup>
            <TableSwitchRow
                label={t('serverSettings.overview.privateProfile')}
                value={visibility === GuildProfileVisibility.RESTRICTED}
                disabled={visibility === undefined}
                onValueChange={change}
            />
        </TableRowGroup>
    )
}
