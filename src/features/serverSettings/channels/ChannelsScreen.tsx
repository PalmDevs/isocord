import { useNavigation, useRoute } from '@react-navigation/native'
import { ChannelType } from '../../../core/discord/channelType'
import { Permission } from '../../../core/discord/permissions'
import { HeaderSubmit } from '../../../design/components/layout/SettingsScaffold'
import { ContextMenu } from '../../../design/components/overlays/ContextMenu'
import { t } from '../../../i18n'
import { openCreateChannel, openEditChannel } from '../../channelSettings'
import { ListScaffold } from '../members/ListScaffold'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { ChannelsList } from './ChannelsList'
import { useMoveChannels } from './useMoveChannels'
import type { ServerSettingsRouteParams } from '../routes'

/**
 * GuildSettingsModalChannels: the server's channels by category, a tap opening a channel's settings. Ours: no
 * Reorder mode, a held handle drags at once, as Roles. Create opens a menu of Channel and Category.
 */
export function ChannelsScreen() {
    const navigation = useNavigation()
    const { guildId } = useRoute().params as ServerSettingsRouteParams
    const guild = useSettingsGuild(Permission.MANAGE_CHANNELS)
    const { rows, onDrop } = useMoveChannels(guildId)
    return (
        <ListScaffold
            title={t('serverSettings.channels')}
            trailing={guild && <CreateMenu guildId={guildId} />}
        >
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

/** The header's Create button, its menu replacing GuildActionSheet's Create Channel and Create Category rows. */
function CreateMenu({ guildId }: { guildId: string }) {
    const navigation = useNavigation()
    return (
        <ContextMenu
            triggerOnLongPress={false}
            items={[
                {
                    label: t('serverSettings.channels.createChannel'),
                    icon: 'CirclePlusIcon',
                    action: () => openCreateChannel(navigation, guildId),
                },
                {
                    label: t('serverSettings.channels.createCategory'),
                    icon: 'FolderPlusIcon',
                    action: () =>
                        openCreateChannel(
                            navigation,
                            guildId,
                            ChannelType.GUILD_CATEGORY,
                        ),
                },
            ]}
        >
            {({ open }) => (
                <HeaderSubmit
                    label={t('serverSettings.channels.create')}
                    enabled
                    submitting={false}
                    onPress={open}
                />
            )}
        </ContextMenu>
    )
}
