import { useIsFocused } from '@react-navigation/native'
import { useState } from 'react'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { SettingsScaffold } from '../../../design/components/layout/SettingsScaffold'
import { t } from '../../../i18n'
import { guildInvitesKey, useGuildInvites } from '../../../stores/guildInvites'
import { setCached } from '../../../stores/requestCache'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { InviteList } from './InviteList'
import { PauseInvitesRow } from './PauseInvitesRow'
import type { GuildInvite } from '../../../stores/guildInvites'

const log = logger('ServerSettings')

/**
 * GuildSettingsModalInstantInvites: the server's invites as cards. Ours: asked again every time the page is
 * focused, the last list showing meanwhile.
 */
export function InvitesScreen() {
    const session = useSession()
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    const focused = useIsFocused()
    const guildId = guild?.id
    const [failed, setFailed] = useState(false)
    const held = useGuildInvites(guildId, {
        enabled: focused,
        refresh: focused,
        onError: error => {
            log.warn('Could not load the invites', error)
            setFailed(true)
        },
    })
    if (!guild) return null
    return (
        <SettingsScaffold title={t('serverSettings.invites')}>
            <PauseInvitesRow guild={guild} />
            <InviteList
                invites={held ?? (failed ? [] : undefined)}
                byChannel
                onRevoked={code =>
                    setCached<GuildInvite[]>(
                        session,
                        guildInvitesKey(guild.id),
                        list =>
                            (list ?? []).filter(invite => invite.code !== code),
                    )
                }
            />
        </SettingsScaffold>
    )
}
