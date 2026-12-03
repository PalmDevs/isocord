import { useSessionStore } from '../../../core/react'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../../design/components/table/TableControlRows'
import {
    TableRow,
    TableRowIcon,
    TableRowTrailingText,
} from '../../../design/components/table/TableRow'
import { channelsStore } from '../../../stores/channels/channels'
import { channelIcon } from '../../servers/channelIcon'
import type { ReactNode } from 'react'
import type { Channel } from '../../../stores/channels/channels'

/** The radio value of "no channel". */
const NONE = ''

interface ChannelSelectProps {
    guildId: string
    label: string
    /** The setting's description, under the label. */
    subLabel?: string
    /** The channel types offered, e.g. text channels for the system channel. */
    types: ReadonlySet<number>
    /** Narrows the offered channels further, e.g. to those the user manages webhooks in. */
    filter?: (channel: Channel) => boolean
    /** The leading icon. */
    icon?: ReactNode
    value: string | null
    /** The label of "no channel", e.g. "No System Messages". Left out when a channel is required. */
    noneLabel?: string
    onChange: (channelId: string | null) => void
    disabled?: boolean
}

/** Returns the ids of the server's channels of `types`, by position (GuildChannelStore.getChannels' order). */
function useChannelIds(guildId: string, types: ReadonlySet<number>): string {
    // Joined so the selector returns a primitive.
    return useSessionStore(channelsStore, state =>
        (state.byGuild[guildId] ?? [])
            .map(id => state.channels[id])
            .filter(
                (channel): channel is Channel =>
                    channel !== undefined && types.has(channel.type),
            )
            .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
            .map(channel => channel.id)
            .join(','),
    )
}

/** A row showing the chosen channel. A tap opens a sheet of the channels to pick from (the reference's channel action sheets). */
export function ChannelSelectRow(props: ChannelSelectProps) {
    const { label, subLabel, icon, value, noneLabel, disabled } = props
    const name = useSessionStore(channelsStore, state =>
        value ? state.channels[value]?.name : undefined,
    )
    return (
        <TableRow
            icon={icon}
            label={label}
            subLabel={subLabel}
            trailing={<TableRowTrailingText text={name ?? noneLabel ?? ''} />}
            arrow
            disabled={disabled}
            onPress={() =>
                openActionSheet(
                    'server-settings-channel',
                    <ChannelSheet {...props} />,
                )
            }
        />
    )
}

function ChannelSheet({
    guildId,
    label,
    types,
    filter,
    value,
    noneLabel,
    onChange,
}: ChannelSelectProps) {
    const close = useCloseSheet()
    const ids = useChannelIds(guildId, types)
    const channels = useSessionStore(channelsStore, state => state.channels)
    return (
        <ActionSheet
            scrollable
            header={<BottomSheetTitleHeader title={label} />}
        >
            <TableRadioGroup
                hasIcons
                value={value ?? NONE}
                onChange={next => {
                    onChange(next === NONE ? null : next)
                    close()
                }}
            >
                {noneLabel !== undefined && (
                    <TableRadioRow value={NONE} label={noneLabel} />
                )}
                {(ids ? ids.split(',') : []).map(id => {
                    const channel = channels[id]
                    return (
                        channel &&
                        (!filter || filter(channel)) && (
                            <TableRadioRow
                                key={id}
                                value={id}
                                icon={
                                    <TableRowIcon
                                        name={channelIcon(channel.type)}
                                    />
                                }
                                label={channel.name ?? ''}
                            />
                        )
                    )
                })}
            </TableRadioGroup>
        </ActionSheet>
    )
}
