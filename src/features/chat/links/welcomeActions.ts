import { navigateRoot } from '../../../core/rootNavigation'
import { channelsStore } from '../../../stores/channels/channels'
import { openAddAccess } from '../../channelSettings/permissions/AddAccessSheet'
import { openChannelMembersSheet } from '../../channelSettings/permissions/ChannelMembersSheet'
import { CHANNEL_SETTINGS_ROUTES } from '../../channelSettings/routes'
import { WelcomeLinkAction } from './chatLink'
import type { Session } from '../../../core/session'
import type { GuildChannel } from '../../channelSettings/permissions/useOverwriteChannel'

/** A link of a server channel's welcome row (LinkManageButtons, ChannelAccessInfo). */
export function handleWelcomeLink(
    session: Session,
    channelId: string,
    action: WelcomeLinkAction,
): void {
    const channel = session.get(channelsStore).getState().channels[channelId]
    if (!channel?.guild_id) return
    switch (action) {
        case WelcomeLinkAction.addAccess:
            // openAddMembersActionSheet.
            openAddAccess(channel as GuildChannel)
            return
        case WelcomeLinkAction.edit:
            // ChannelSettingsActionCreators.setSection(OVERVIEW) and open.
            navigateRoot(CHANNEL_SETTINGS_ROUTES.editChannel, { channelId })
            return
        case WelcomeLinkAction.access:
            openChannelMembersSheet(channelId)
            return
    }
}
