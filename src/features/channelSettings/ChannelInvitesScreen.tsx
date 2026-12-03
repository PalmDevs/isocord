import { useIsFocused, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import { logger } from '../../core/log'
import { useSession } from '../../core/react'
import { SettingsScaffold } from '../../design/components/layout/SettingsScaffold'
import { t } from '../../i18n'
import { channelInvitesKey, useChannelInvites } from '../../stores/guildInvites'
import { setCached } from '../../stores/requestCache'
import { InviteList } from '../serverSettings/invites/InviteList'
import { useManagedChannel } from './permissions'
import type { GuildInvite } from '../../stores/guildInvites'
import type { ChannelRouteParams } from './routes'

const log = logger('ChannelSettings')

/** The channel's invites, as the server's Invites page lists them, sorted by inviter. */
function ChannelInvites({ channelId }: { channelId: string }) {
    const session = useSession()
    const focused = useIsFocused()
    const [failed, setFailed] = useState(false)
    const held = useChannelInvites(channelId, {
        enabled: focused,
        refresh: focused,
        onError: error => {
            log.warn('Could not load the invites', error)
            setFailed(true)
        },
    })
    return (
        <InviteList
            invites={held ?? (failed ? [] : undefined)}
            byChannel={false}
            onRevoked={code =>
                setCached<GuildInvite[]>(
                    session,
                    channelInvitesKey(channelId),
                    list => (list ?? []).filter(invite => invite.code !== code),
                )
            }
        />
    )
}

/** ChannelSettingsInstantInvites. Ours: asked again on focus, the last list showing meanwhile. */
export function ChannelInvitesScreen() {
    const { channelId } = useRoute().params as ChannelRouteParams
    const channel = useManagedChannel(channelId)
    return (
        channel && (
            <SettingsScaffold title={t('channelSettings.invites')}>
                <ChannelInvites channelId={channel.id} />
            </SettingsScaffold>
        )
    )
}
