import { useNavigation, useRoute } from '@react-navigation/native'
import { Permission } from '../../../core/discord/permissions'
import { t } from '../../../i18n'
import { openEditChannel } from '../../channelSettings'
import { ListScaffold } from '../members/ListScaffold'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { ChannelsList } from './ChannelsList'
import { useMoveChannels } from './useMoveChannels'
import type { ServerSettingsRouteParams } from '../routes'

/**
 * GuildSettingsModalChannels: the server's channels by category, a tap opening a channel's settings. Ours: no
 * Reorder mode, a held handle drags at once, as Roles. No Create button.
 */
export function ChannelsScreen() {
    const navigation = useNavigation()
    const { guildId } = useRoute().params as ServerSettingsRouteParams
    const guild = useSettingsGuild(Permission.MANAGE_CHANNELS)
    const { rows, onDrop } = useMoveChannels(guildId)
    return (
        <ListScaffold title={t('serverSettings.channels')}>
            {guild && (
                <ChannelsList
                    rows={rows}
                    movable
                    onOpen={id => openEditChannel(navigation, id)}
                    onDrop={onDrop}
                />
            )}
        </ListScaffold>
    )
}
