import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Share } from 'react-native'
import { inviteUrl } from '../../core/discord/inviteUrl'
import { logger } from '../../core/log'
import { useSession } from '../../core/react'
import { openActionSheet } from '../../design/components/sheets/sheetStore'
import { t } from '../../i18n'
import { createFriendInvite } from '../../stores/relationships'
import { showToast } from '../toasts'
import { QrSheet } from './QrSheet'

const log = logger('Friends')

type InviteAction = 'share' | 'copy' | 'qr'

/**
 * Returns what runs an action of the Add Friends invite row, and the one that waits for the invite. The invite is
 * created by the first action and kept for the next ones.
 */
export function useFriendInvite() {
    const session = useSession()
    const [url, setUrl] = useState<string>()
    const [pending, setPending] = useState<InviteAction>()

    const getUrl = async () => {
        if (url) return url
        const created = inviteUrl(await createFriendInvite(session))
        setUrl(created)
        return created
    }
    const run = async (action: InviteAction) => {
        if (pending) return
        setPending(action)
        try {
            await ACTIONS[action](await getUrl())
        } catch (error) {
            log.warn('A friend invite action failed', error)
            showToast({ content: t('error.generic'), variant: 'critical' })
        }
        setPending(undefined)
    }
    return { run, pending }
}

const ACTIONS: Record<InviteAction, (url: string) => unknown> = {
    // handleOpenShareSheet. The system sheet stays up, so it is not waited for.
    share: url => {
        Share.share({ message: url }).catch(error =>
            log.warn('Sharing a friend invite failed', error),
        )
    },
    copy: async url => {
        await Clipboard.setStringAsync(url)
        showToast({
            key: 'invite-copied',
            content: t('chat.actions.copiedLink'),
        })
    },
    qr: url => openActionSheet('friend-invite-qr', <QrSheet url={url} />),
}
