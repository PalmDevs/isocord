import { timeoutEnd } from '../../core/discord/guild'
import { computePermissions, Permission } from '../../core/discord/permissions'
import { useSession, useSessionStore } from '../../core/react'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { ContextMenu } from '../../design/components/overlays/ContextMenu'
import { hideAllActionSheets } from '../../design/components/sheets/sheetStore'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { guildsStore } from '../../stores/guilds'
import { membersStore } from '../../stores/members'
import { banMember, kickMember, timeoutMember } from '../../stores/moderation'
import { canManageMember } from '../serverSettings/members/hierarchy'
import { openMemberEdit } from '../serverSettings/members/routes'
import { TIMEOUT_DURATIONS } from './constants'
import { ProfileSection } from './ProfileSection'
import { useVoiceModeration } from './useVoiceModeration'

const MODERATION_ALERT_KEY = 'user-profile-moderation'

/**
 * UserProfileModeratorActions: Move to, Timeout, the voice rows, Kick and Ban. Timeout reads Remove Timeout for a
 * member who is timed out (isMemberCommunicationDisabled). Timeout, Kick and Ban each sit
 * behind a confirmation, the voice rows (useVoiceModeration) run at once as the reference's do.
 * Icons as the reference: ClockWarningIcon, UserMinusIcon, HammerIcon. Shown to a member with the
 * permission, for a member below them in the role hierarchy (canManageUser, canKickMember, canBanMember).
 */
export function ProfileModeration({
    guildId,
    userId,
    name,
    roles,
    isMember = true,
    showManage = true,
}: {
    guildId: string
    userId: string
    name: string
    /** The user's roles in the guild, for the role hierarchy. */
    roles: string[]
    /** False once the user has left the guild. Ban still applies. */
    isMember?: boolean
    /** False on the member edit screen, which the Manage row opens. */
    showManage?: boolean
}) {
    const session = useSession()
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const timedOut = useSessionStore(
        membersStore,
        state =>
            timeoutEnd(
                state.members[guildId]?.[userId]?.communication_disabled_until,
                Date.now(),
            ) !== undefined,
    )
    const { moveRows, stateRows } = useVoiceModeration(guildId, userId)
    if (!guild) return null
    // Timeout, Kick and Ban follow the role hierarchy, which spares ourselves and the owner. The voice rows do not.
    // A user who left has no roles to outrank.
    const isOther = userId !== session.userId && userId !== guild.ownerId
    const manageable =
        isOther &&
        (!isMember || canManageMember(guild, session.userId, userId, roles))
    const permissions = computePermissions(guild, undefined, session.userId)
    const can = (bit: bigint) => (permissions & bit) === bit
    // The member edit screen: their roles, or their nickname below us in the hierarchy.
    const canManage =
        showManage &&
        isOther &&
        isMember &&
        (can(Permission.MANAGE_ROLES) ||
            (manageable && can(Permission.MANAGE_NICKNAMES)))
    const canTimeout =
        manageable && isMember && can(Permission.MODERATE_MEMBERS)
    const canKick = manageable && isMember && can(Permission.KICK_MEMBERS)
    const canBan = manageable && can(Permission.BAN_MEMBERS)
    if (
        !canManage &&
        !canTimeout &&
        !canKick &&
        !canBan &&
        moveRows.length === 0 &&
        stateRows.length === 0
    )
        return null

    const confirm = (
        title: string,
        content: string,
        confirmText: string,
        onConfirm: () => Promise<void>,
    ) =>
        showConfirmModal({
            key: MODERATION_ALERT_KEY,
            title,
            content,
            confirmText,
            onConfirm,
        })
    return (
        <ProfileSection title={t('userProfile.moderatorActions')}>
            <TableRowGroup hasIcons>
                {moveRows}
                {canManage && (
                    <TableRow
                        label={t('userProfile.manage')}
                        icon={<TableRowIcon name="SettingsIcon" />}
                        onPress={() => {
                            hideAllActionSheets()
                            openMemberEdit(guildId, userId)
                        }}
                    />
                )}
                {canTimeout && timedOut && (
                    <TableRow
                        label={t('userProfile.removeTimeout')}
                        icon={<TableRowIcon name="ClockWarningIcon" />}
                        // GuildEnableCommunicationAlert, without its countdown and help link.
                        onPress={() =>
                            showConfirmModal({
                                key: MODERATION_ALERT_KEY,
                                title: t('userProfile.removeTimeout'),
                                content: t('userProfile.removeTimeoutBody'),
                                confirmText: t('userProfile.removeTimeout'),
                                variant: 'primary',
                                onConfirm: () =>
                                    timeoutMember(
                                        session,
                                        guildId,
                                        userId,
                                        null,
                                    ),
                            })
                        }
                    />
                )}
                {canTimeout && !timedOut && (
                    <ContextMenu
                        triggerOnLongPress={false}
                        title={t('userProfile.timeoutDuration')}
                        items={TIMEOUT_DURATIONS.map(({ key, ms }) => ({
                            label: t(key),
                            onPress: () =>
                                confirm(
                                    t('userProfile.timeoutTitle', {
                                        user: name,
                                    }),
                                    t(key),
                                    t('userProfile.timeout'),
                                    () =>
                                        timeoutMember(
                                            session,
                                            guildId,
                                            userId,
                                            new Date(
                                                Date.now() + ms,
                                            ).toISOString(),
                                        ),
                                ),
                        }))}
                    >
                        {({ open }) => (
                            <TableRow
                                label={t('userProfile.timeout')}
                                icon={<TableRowIcon name="ClockWarningIcon" />}
                                onPress={open}
                            />
                        )}
                    </ContextMenu>
                )}
                {stateRows}
                {canKick && (
                    <TableRow
                        variant="danger"
                        label={t('userProfile.kick')}
                        icon={
                            <TableRowIcon
                                name="UserMinusIcon"
                                variant="danger"
                            />
                        }
                        onPress={() =>
                            confirm(
                                t('userProfile.kickTitle', { user: name }),
                                t('userProfile.kickBody', { user: name }),
                                t('userProfile.kick'),
                                () => kickMember(session, guildId, userId),
                            )
                        }
                    />
                )}
                {canBan && (
                    <TableRow
                        variant="danger"
                        label={t('userProfile.ban')}
                        icon={
                            <TableRowIcon name="HammerIcon" variant="danger" />
                        }
                        onPress={() =>
                            confirm(
                                t('userProfile.banTitle', { user: name }),
                                t('userProfile.banBody', { user: name }),
                                t('userProfile.ban'),
                                () => banMember(session, guildId, userId),
                            )
                        }
                    />
                )}
            </TableRowGroup>
        </ProfileSection>
    )
}
