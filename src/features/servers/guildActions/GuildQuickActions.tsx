import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    computePermissions,
    Permission,
    VIEW_GUILD_SETTINGS,
} from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { can } from '../../../stores/permissions'
import { openGuildNotificationSettings } from '../../notificationSettings'
import { openServerSettings } from '../../serverSettings'
import { openInviteSheet } from './invite/InviteSheet'
import type { Guild } from '../../../stores/guilds'

/**
 * GuildActionSheetPrimaryActions row: invite, notification settings and server settings buttons. Ours drops
 * Mute (it is in the notification settings) and has Settings in place of Search (the server header has it).
 */
export function GuildQuickActions({ guild }: { guild: Guild }) {
    const session = useSession()
    const close = useCloseSheet()
    const canInvite = useSessionStore(channelsStore, state =>
        (state.byGuild[guild.id] ?? []).some(id =>
            can(
                session,
                id,
                Permission.VIEW_CHANNEL | Permission.CREATE_INSTANT_INVITE,
            ),
        ),
    )
    // PermissionUtils.canAccessGuildSettings.
    const canSettings =
        (computePermissions(guild, undefined, session.userId) &
            VIEW_GUILD_SETTINGS) !==
        0n
    return (
        <View style={styles.quickBar}>
            {canInvite && (
                <IconButton
                    variant="secondary"
                    size="lg"
                    icon="GroupPlusIcon"
                    label={t('servers.header.invite')}
                    grow
                    onPress={() => openInviteSheet(guild)}
                />
            )}
            <IconButton
                variant="secondary"
                size="lg"
                icon="BellIcon"
                label={t('settings.notifications')}
                grow
                onPress={() => openGuildNotificationSettings(guild.id)}
            />
            {canSettings && (
                <IconButton
                    variant="secondary"
                    size="lg"
                    icon="SettingsIcon"
                    label={t('settings.title')}
                    grow
                    onPress={() => {
                        close()
                        openServerSettings(guild.id)
                    }}
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    quickBar: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: theme.space.PX_8,
    },
}))
