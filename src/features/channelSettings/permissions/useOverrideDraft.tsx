import { useState } from 'react'
import { HelpdeskArticle, helpArticleUrl } from '../../../core/discord/helpdesk'
import { computePermissions } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { openLink } from '../../../core/openLink'
import { useSession, useSessionStore } from '../../../core/react'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { useDiscardGuard } from '../../../design/components/modals/useDiscardGuard'
import { t } from '../../../i18n'
import { putPermissionOverwrite } from '../../../stores/channels/channelActions'
import { guildsStore } from '../../../stores/guilds'
import { showToast } from '../../toasts'
import { AlertBody } from '../AlertBody'
import {
    OverrideState,
    overwriteOf,
    sameOverwrite,
    withState,
} from './overwrites'
import type { PermissionOverwrite } from '../../../core/discord/permissions'
import type { GuildChannel } from './useOverwriteChannel'

const log = logger('ChannelSettings')

/** ChannelSettingsPermissionsOverrides' alert when a deny would take the permission from the user too. */
function showCantDeny(name: string) {
    showConfirmModal({
        key: 'override-cant-deny',
        title: t('channelPermissions.cantDenyTitle'),
        content: (
            <AlertBody
                textKey="channelPermissions.cantDenyBody"
                values={{ name }}
            />
        ),
        confirmText: t('channelPermissions.helpDesk'),
        cancelText: t('common.cancel'),
        onConfirm: () =>
            openLink(helpArticleUrl(HelpdeskArticle.PERMISSIONS_TUTORIAL)),
    })
}

/**
 * The overwrite being edited, saved in one PUT. Ours: the reference saves each change at once. Leaving with
 * unsaved changes asks first.
 */
export function useOverrideDraft(
    channel: GuildChannel,
    id: string,
    type: number,
    name: string,
) {
    const session = useSession()
    const guild = useSessionStore(
        guildsStore,
        state => state.guilds[channel.guild_id],
    )
    const existing = channel.permission_overwrites?.some(
        overwrite => overwrite.id === id,
    )
    const held = overwriteOf(channel, id, type)
    const [draft, setDraft] = useState<PermissionOverwrite>(held)
    const [submitting, setSubmitting] = useState(false)
    // A new overwrite can be saved empty, as the reference creates it.
    const hasChanges = !existing || !sameOverwrite(draft, held)
    const close = useDiscardGuard(hasChanges)

    /** Whether the user would still hold `bit` with `next` in place (PermissionStore.can with overwrites). */
    const keeps = (next: PermissionOverwrite, bit: bigint) => {
        if (!guild) return true
        const overwrites = (channel.permission_overwrites ?? [])
            .filter(overwrite => overwrite.id !== id)
            .concat(next)
        const mine = computePermissions(
            guild,
            { ...channel, permission_overwrites: overwrites },
            session.userId,
        )
        return (mine & bit) !== 0n
    }

    const set = (bit: bigint, state: OverrideState) => {
        const next = withState(draft, bit, state)
        const before = keeps(draft, bit)
        if (state === OverrideState.DENY && before && !keeps(next, bit))
            return showCantDeny(name)
        setDraft(next)
    }

    const save = async () => {
        setSubmitting(true)
        try {
            await putPermissionOverwrite(session, channel.id, draft)
            showToast({ content: t('serverSettings.saved') })
            close()
        } catch (error) {
            log.warn('Could not save the overwrite', error)
            showToast({
                key: 'channel-permissions-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        } finally {
            setSubmitting(false)
        }
    }
    return { draft, set, save, submitting, hasChanges }
}
