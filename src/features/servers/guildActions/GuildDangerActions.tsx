import { GuildFeature } from '../../../core/discord/guild'
import {
    computePermissions,
    INCIDENT_MODERATOR_PERMISSIONS,
} from '../../../core/discord/permissions'
import { useSession } from '../../../core/react'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import {
    ActionSheetRow,
    ActionSheetRowGroup,
    ActionSheetRowIcon,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import { t } from '../../../i18n'
import { leaveGuild } from '../../../stores/guildActions'
import { isUnderLockdown } from '../../serverSettings/invites/incidents'
import { SecurityActionsSheet } from '../../serverSettings/invites/SecurityActionsSheet'
import { showToast } from '../../toasts'
import type { Session } from '../../../core/session'
import type { Guild } from '../../../stores/guilds'

/** LeaveServerAlert: confirms, then leaves the server. */
function confirmLeaveGuild(session: Session, guild: Guild): void {
    const isHub = guild.features?.includes(GuildFeature.HUB) ?? false
    showConfirmModal({
        key: 'guild-action-sheet-leave-server',
        title: t(isHub ? 'guildActions.leaveHub' : 'guildActions.leaveServer'),
        content: t('guildActions.leaveConfirm', { name: guild.name }),
        confirmText: t('channelActions.leaveConfirm'),
        cancelText: t('channelActions.leaveCancel'),
        onConfirm: async () => {
            try {
                await leaveGuild(session, guild.id)
            } catch {
                showToast({
                    key: 'leave-guild-error',
                    variant: 'critical',
                    content: t('guildActions.error'),
                })
            }
        },
    })
}

/**
 * GuildActionSheetSecondaryActions: Security Actions for moderators (useGuildIncidentsState), and leave server,
 * hidden for the owner. Ours keeps Leave for moderators, where the reference swaps it out.
 */
export function GuildDangerActions({ guild }: { guild: Guild }) {
    const session = useSession()
    const close = useCloseSheet()
    const canLeave = guild.ownerId !== session.userId
    const canSecure =
        (computePermissions(guild, undefined, session.userId) &
            INCIDENT_MODERATOR_PERMISSIONS) !==
        0n
    if (!canLeave && !canSecure) return null
    const isHub = guild.features?.includes(GuildFeature.HUB) ?? false
    return (
        <ActionSheetRowGroup hasIcons>
            {canSecure && (
                <ActionSheetRow
                    icon={
                        <ActionSheetRowIcon
                            name="ShieldLockIcon"
                            variant="danger"
                        />
                    }
                    label={t(
                        isUnderLockdown(guild.incidentsData)
                            ? 'guildActions.editSecurityActions'
                            : 'serverSettings.security.title',
                    )}
                    variant="danger"
                    onPress={() => {
                        close()
                        openActionSheet(
                            'guild-security-actions',
                            <SecurityActionsSheet guild={guild} />,
                        )
                    }}
                />
            )}
            {canLeave && (
                <ActionSheetRow
                    icon={
                        <ActionSheetRowIcon
                            name="DoorExitIcon"
                            variant="danger"
                        />
                    }
                    label={t(
                        isHub
                            ? 'guildActions.leaveHub'
                            : 'guildActions.leaveServer',
                    )}
                    variant="danger"
                    onPress={() => {
                        close()
                        confirmLeaveGuild(session, guild)
                    }}
                />
            )}
        </ActionSheetRowGroup>
    )
}
