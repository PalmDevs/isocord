import { GuildFeature } from '../../../core/discord/guild'
import { Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import {
    ActionSheetRow,
    ActionSheetRowGroup,
    ActionSheetRowIcon,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import { t } from '../../../i18n'
import { channelsStore, isThread } from '../../../stores/channels/channels'
import { can } from '../../../stores/permissions'
import { ackGuild } from '../../../stores/readStates'
import { toggleHideMutedChannels } from '../../../stores/settings/notificationActions'
import { toggleShowAllChannels } from '../../../stores/settings/settingsActions'
import { settingsStore } from '../../../stores/settings/settingsStore'
import { isOptInEnabledForGuild } from '../../../stores/unreadPolicy'
import { openChannelBrowser } from '../../chat/links/openChannel'
import { useGuildHasUnread } from './useGuildHasUnread'
import type { Guild } from '../../../stores/guilds'
import type { GuildActionNavigation } from './types'

/** Mark as read, channel browser and the create channel and category rows. */
export function GuildChannelActions({
    guild,
    navigation,
}: {
    guild: Guild
    navigation?: GuildActionNavigation
}) {
    const session = useSession()
    const close = useCloseSheet()
    const hasUnread = useGuildHasUnread(guild.id)
    const isCommunity =
        guild.features?.includes(GuildFeature.COMMUNITY) ?? false
    const isHub = guild.features?.includes(GuildFeature.HUB) ?? false
    const onboarding =
        guild.features?.includes(GuildFeature.GUILD_ONBOARDING_HAS_PROMPTS) ??
        false

    const openBrowser = () => {
        close()
        if (navigation)
            navigation.navigate('channelBrowser', { guildId: guild.id })
        else openChannelBrowser(guild.id, 'customize')
    }

    return (
        <ActionSheetRowGroup hasIcons>
            <ActionSheetRow
                icon={<ActionSheetRowIcon name="EyeIcon" />}
                label={t('chat.markAsRead')}
                disabled={!hasUnread}
                onPress={() => {
                    close()
                    ackGuild(session, guild.id)
                }}
            />
            {isCommunity && !isHub && (
                <ActionSheetRow
                    icon={
                        <ActionSheetRowIcon name="ChannelListMagnifyingGlassIcon" />
                    }
                    label={t(
                        onboarding
                            ? 'channelsAndRoles.title'
                            : 'channelBrowser.title',
                    )}
                    arrow
                    onPress={openBrowser}
                />
            )}
            {isCommunity && !isHub && <ShowAllChannelsRow guild={guild} />}
            {!isHub && <HideMutedChannelsRow guildId={guild.id} />}
        </ActionSheetRowGroup>
    )
}

/** Show All Channels switch: turns the server's opt-in channel list off. */
export function ShowAllChannelsRow({ guild }: { guild: Guild }) {
    const session = useSession()
    const optInEnabled = useSessionStore(settingsStore, state =>
        isOptInEnabledForGuild(state, guild),
    )
    const viewableIds = () => {
        const { byGuild, channels } = session.get(channelsStore).getState()
        return (byGuild[guild.id] ?? []).filter(id => {
            const channel = channels[id]
            return (
                channel !== undefined &&
                !isThread(channel) &&
                can(session, id, Permission.VIEW_CHANNEL)
            )
        })
    }
    return (
        <TableSwitchRow
            icon={<ActionSheetRowIcon name="ChannelListIcon" />}
            label={t('guildActions.showAllChannels')}
            value={!optInEnabled}
            onValueChange={() =>
                toggleShowAllChannels(session, guild, viewableIds())
            }
        />
    )
}

/** HideMutedChannelsOption. */
export function HideMutedChannelsRow({ guildId }: { guildId: string }) {
    const session = useSession()
    const hideMuted = useSessionStore(
        settingsStore,
        state => state.guildSettings[guildId]?.hideMutedChannels === true,
    )
    return (
        <TableSwitchRow
            icon={<ActionSheetRowIcon name="EyeSlashIcon" />}
            label={t('guildActions.hideMutedChannels')}
            value={hideMuted}
            onValueChange={() => toggleHideMutedChannels(session, guildId)}
        />
    )
}
