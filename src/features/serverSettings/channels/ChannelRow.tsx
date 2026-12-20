import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { useSessionStore } from '../../../core/react'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Text } from '../../../design/components/Text'
import { TableRowInner } from '../../../design/components/table/TableRow'
import { Icon } from '../../../design/icons/Icon'
import { channelsStore } from '../../../stores/channels/channels'
import { useChannelIcon } from '../../servers/useChannelIcon'
import { CHANNEL_ROW_HEIGHT } from './channelsDragState'
import type { ChannelSettingsRow } from './channelsOrder'

/**
 * GuildSettingsModalChannels' ChannelItem and Category: a category as a folder, its channels indented under it,
 * each with its drag handle. `start` and `end` round the ends of the list's card.
 */
export function ChannelRow({
    row,
    movable,
    start = true,
    end = true,
    onPress,
}: {
    row: ChannelSettingsRow
    movable: boolean
    start?: boolean
    end?: boolean
    onPress?: () => void
}) {
    const name = useSessionStore(
        channelsStore,
        state => state.channels[row.id]?.name ?? '',
    )
    const channel = useSessionStore(
        channelsStore,
        state => state.channels[row.id],
    )
    // GuildSettingsModalChannels: getChannelIconComponent.
    const icon = useChannelIcon(channel)
    const category = row.type === 'category'
    return (
        <View style={styles.slot}>
            <RipplePressable
                accessibilityRole="button"
                onPress={onPress}
                style={styles.card(start, end)}
            >
                <View style={styles.indent(row.parentId !== null)}>
                    <TableRowInner
                        height={CHANNEL_ROW_HEIGHT}
                        icon={
                            <Icon
                                name={category ? 'FolderIcon' : icon}
                                color="INTERACTIVE_ICON_DEFAULT"
                            />
                        }
                        label={
                            <Text
                                variant={
                                    category
                                        ? 'text-md/semibold'
                                        : 'text-md/medium'
                                }
                                color={
                                    category
                                        ? 'INTERACTIVE_TEXT_ACTIVE'
                                        : 'INTERACTIVE_TEXT_DEFAULT'
                                }
                                lineClamp={1}
                            >
                                {name}
                            </Text>
                        }
                        trailing={
                            movable && (
                                <Icon
                                    name="DragIcon"
                                    color="INTERACTIVE_ICON_DEFAULT"
                                />
                            )
                        }
                        arrow={!movable}
                    />
                </View>
            </RipplePressable>
        </View>
    )
}

const styles = StyleSheet.create(theme => {
    const radius = theme.modules.mobile.TABLE_ROW_BORDER_RADIUS
    return {
        slot: { paddingHorizontal: theme.space.PX_16 },
        card: (start: boolean, end: boolean) => ({
            backgroundColor: theme.colors.CARD_MUTED_BG,
            borderTopLeftRadius: start ? radius : 0,
            borderTopRightRadius: start ? radius : 0,
            borderBottomLeftRadius: end ? radius : 0,
            borderBottomRightRadius: end ? radius : 0,
            overflow: 'hidden',
        }),
        // A category's channels sit inside it, as a folder's servers.
        indent: (nested: boolean) => ({
            paddingLeft: nested ? theme.space.PX_24 : 0,
        }),
    }
})
