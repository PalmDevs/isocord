import { createElement, useEffect, useState } from 'react'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession, useSessionStore } from '../../../core/react'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { t } from '../../../i18n'
import { moveChannels } from '../../../stores/channels/channelActions'
import { channelsStore } from '../../../stores/channels/channels'
import { useGuildPermissions } from '../../../stores/permissions'
import { AlertBody } from '../../channelSettings/AlertBody'
import { showToast } from '../../toasts'
import { channelRows } from './channelRows'
import {
    hasLanded,
    moveRows,
    positionsAfterMove,
    shouldAskSync,
    withPending,
} from './channelsOrder'
import type { ChannelPosition } from '../../../stores/channels/channelActions'
import type { Channel } from '../../../stores/channels/channels'
import type { ChannelDrag } from './channelsDragState'

const log = logger('ServerSettings')

/**
 * Returns the channels list's rows and the drop that moves one. Places sent but not yet back from the gateway
 * are shown meanwhile, as useMoveRoles does. A failed move goes back to the held order.
 */
export function useMoveChannels(guildId: string) {
    const session = useSession()
    const permissions = useGuildPermissions(guildId)
    const [pending, setPending] = useState<ChannelPosition[] | null>(null)
    const ids = useSessionStore(channelsStore, state => state.byGuild[guildId])
    const byId = useSessionStore(channelsStore, state => state.channels)
    const held = (ids ?? [])
        .map(id => byId[id])
        .filter((channel): channel is Channel => channel !== undefined)
    const landed = pending !== null && hasLanded(byId, pending)
    useEffect(() => {
        if (landed) setPending(null)
    }, [landed])
    const channels = withPending(held, pending)
    const rows = channelRows(channels)

    const send = (moves: ChannelPosition[]) => {
        moveChannels(session, guildId, moves).catch(error => {
            log.warn('Could not move the channel', error)
            setPending(null)
            showToast({
                key: 'server-settings-channels-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        })
    }
    const onDrop = (drag: ChannelDrag) => {
        const result = moveRows(rows, drag.shown, drag.from, drag.over)
        const moves = positionsAfterMove(channels, rows, result)
        if (moves.length === 0) return
        // Over earlier moves still in flight.
        const next = new Map(pending?.map(move => [move.id, move]))
        for (const move of moves) next.set(move.id, move)
        setPending([...next.values()])
        const move = moves.find(
            item => item.id === drag.rowId && item.parent_id,
        )
        const channel = byId[drag.rowId]
        const category = move?.parent_id ? byId[move.parent_id] : undefined
        const ask =
            channel &&
            category &&
            (permissions & Permission.MANAGE_ROLES) !== 0n &&
            shouldAskSync(
                channel,
                channel.parent_id ? byId[channel.parent_id] : undefined,
                category,
                guildId,
            )
        if (!ask) {
            send(moves)
            return
        }
        showConfirmModal({
            key: 'sync-permissions',
            title: t('serverSettings.channels.syncTitle'),
            content: createElement(AlertBody, {
                textKey: 'serverSettings.channels.syncBody',
                values: {
                    channelName: channel.name ?? '',
                    categoryName: category.name ?? '',
                },
            }),
            confirmText: t('serverSettings.channels.sync'),
            cancelText: t('serverSettings.channels.keep'),
            variant: 'primary',
            dismissable: false,
            onConfirm: () =>
                send(
                    moves.map(item =>
                        item === move
                            ? { ...item, lock_permissions: true }
                            : item,
                    ),
                ),
            onCancel: () => send(moves),
        })
    }
    return { rows, onDrop }
}
