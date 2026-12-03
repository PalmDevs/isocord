import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Permission } from '../../../../core/discord/permissions'
import { useSession } from '../../../../core/react'
import { IconButton } from '../../../../design/components/buttons/IconButton'
import { showConfirmModal } from '../../../../design/components/modals/showAlert'
import { ContextMenu } from '../../../../design/components/overlays/ContextMenu'
import { openActionSheet } from '../../../../design/components/sheets/sheetStore'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import { useGuildPermissions } from '../../../../stores/permissions'
import { TIMEOUT_DURATIONS } from '../../../userProfile/constants'
import { BULK_ROLES_SHEET, BulkRolesSheet } from './BulkRolesSheet'
import { banAll, kickAll, timeoutAll } from './bulkActions'
import type { Guild } from '../../../../stores/guilds'

const CONFIRM_KEY = 'server-settings-bulk-confirm'

/** Timeout, and the menu of how long. */
function TimeoutButton({
    onPick,
}: {
    onPick: (label: string, ms: number) => void
}) {
    return (
        <ContextMenu
            triggerOnLongPress={false}
            title={t('userProfile.timeoutDuration')}
            items={TIMEOUT_DURATIONS.map(({ key, ms }) => ({
                label: t(key),
                onPress: () => onPick(t(key), ms),
            }))}
        >
            {({ open }) => (
                <IconButton
                    icon="ClockWarningIcon"
                    variant="secondary"
                    size="sm"
                    accessibilityLabel={t('userProfile.timeout')}
                    onPress={open}
                />
            )}
        </ContextMenu>
    )
}

/**
 * GuildMemberSafetyBulkActions, as a bar over the list while members are picked: how many, Edit Roles, Timeout,
 * Kick and Ban by permission, and Clear selection. `onDone` gets the members that left the server.
 */
export function SelectionBar({
    guild,
    userIds,
    onDone,
    onClear,
}: {
    guild: Guild
    userIds: string[]
    onDone: (gone?: Set<string>) => void
    onClear: () => void
}) {
    const session = useSession()
    const permissions = useGuildPermissions(guild.id)
    const can = (bit: bigint) => (permissions & bit) === bit
    const count = userIds.length
    const confirm = (
        title: string,
        content: string,
        confirmText: string,
        run: () => Promise<Set<string> | undefined>,
    ) =>
        showConfirmModal({
            key: CONFIRM_KEY,
            title,
            content,
            confirmText,
            onConfirm: async () => onDone(await run()),
        })
    return (
        <View style={styles.bar}>
            <Text
                variant="text-md/semibold"
                color="TEXT_STRONG"
                style={styles.count}
            >
                {t('serverSettings.members.selected', { count })}
            </Text>
            {can(Permission.MANAGE_ROLES) && (
                <IconButton
                    icon="ShieldUserIcon"
                    variant="secondary"
                    size="sm"
                    accessibilityLabel={t('serverSettings.members.editRoles')}
                    onPress={() =>
                        openActionSheet(
                            BULK_ROLES_SHEET,
                            <BulkRolesSheet
                                guild={guild}
                                userIds={userIds}
                                onDone={() => onDone()}
                            />,
                        )
                    }
                />
            )}
            {can(Permission.MODERATE_MEMBERS) && (
                <TimeoutButton
                    onPick={(label, ms) =>
                        confirm(
                            t('serverSettings.members.bulkTimeoutTitle', {
                                count,
                            }),
                            label,
                            t('userProfile.timeout'),
                            async () => {
                                await timeoutAll(session, guild.id, userIds, ms)
                                return undefined
                            },
                        )
                    }
                />
            )}
            {can(Permission.KICK_MEMBERS) && (
                <IconButton
                    icon="UserMinusIcon"
                    variant="secondary"
                    size="sm"
                    accessibilityLabel={t('userProfile.kick')}
                    onPress={() =>
                        confirm(
                            t('serverSettings.members.bulkKickTitle', {
                                count,
                            }),
                            t('serverSettings.members.bulkKickBody'),
                            t('userProfile.kick'),
                            () => kickAll(session, guild.id, userIds),
                        )
                    }
                />
            )}
            {can(Permission.BAN_MEMBERS | Permission.MANAGE_GUILD) && (
                <IconButton
                    icon="HammerIcon"
                    variant="critical-primary"
                    size="sm"
                    accessibilityLabel={t('userProfile.ban')}
                    onPress={() =>
                        confirm(
                            t('serverSettings.members.bulkBanTitle', { count }),
                            t('serverSettings.members.bulkBanBody'),
                            t('userProfile.ban'),
                            () => banAll(session, guild.id, userIds),
                        )
                    }
                />
            )}
            <IconButton
                icon="XSmallIcon"
                variant="icon-only"
                size="sm"
                accessibilityLabel={t('serverSettings.members.clearSelection')}
                onPress={onClear}
            />
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    bar: {
        position: 'absolute',
        left: theme.space.PX_16,
        right: theme.space.PX_16,
        bottom: runtime.insets.bottom + theme.space.PX_16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        padding: theme.space.PX_8,
        paddingLeft: theme.space.PX_16,
        borderRadius: theme.radii.lg,
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGHEST,
        borderWidth: 1,
        borderColor: theme.colors.BORDER_SUBTLE,
    },
    count: { flex: 1 },
}))
