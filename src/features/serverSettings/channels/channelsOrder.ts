import type { PermissionOverwrite } from '../../../core/discord/permissions'
import type { ChannelPosition } from '../../../stores/channels/channelActions'
import type { Channel } from '../../../stores/channels/channels'

/** A row of the channels list: a category, as a servers bar folder, or a channel in it, as a server. */
export interface ChannelSettingsRow {
    type: 'category' | 'channel'
    id: string
    /** The category the channel is in, null at the top level. Always null for a category. */
    parentId: string | null
    /** Voice and stage channels sort under the text ones of their category. */
    voice: boolean
}

/** Applies `pending` places, sent but not yet back from the gateway, over the held channels. */
export function withPending(
    channels: Channel[],
    pending: ChannelPosition[] | null,
): Channel[] {
    if (!pending) return channels
    const moved = new Map(pending.map(move => [move.id, move]))
    return channels.map(channel => {
        const move = moved.get(channel.id)
        if (!move) return channel
        return {
            ...channel,
            position: move.position,
            parent_id:
                move.parent_id === undefined
                    ? channel.parent_id
                    : move.parent_id,
        }
    })
}

/** The rows drawn while the row at `from` is held: a held category's channels go with it, out of the list. */
export function dragRows(
    rows: ChannelSettingsRow[],
    from: number,
): ChannelSettingsRow[] {
    const held = rows[from]
    if (held?.type !== 'category') return rows
    return rows.filter(row => row.parentId !== held.id)
}

/**
 * The rows after the held row of `shown` (the drag's rows) at `from` is dropped at `over`. A channel lands in the
 * category above it, or at the top level above the first one. A category takes its channels with it.
 */
export function moveRows(
    rows: ChannelSettingsRow[],
    shown: ChannelSettingsRow[],
    from: number,
    over: number,
): ChannelSettingsRow[] {
    const order = [...shown]
    const [held] = order.splice(from, 1)
    if (!held) return rows
    order.splice(over, 0, held)
    const result: ChannelSettingsRow[] = []
    let parentId: string | null = null
    for (const row of order) {
        if (row.type === 'category') {
            parentId = row.id
            result.push(row)
            if (row.id === held.id)
                result.push(...rows.filter(child => child.parentId === row.id))
        } else if (row.parentId !== held.id || held.type !== 'category') {
            result.push({ ...row, parentId })
        }
    }
    return result
}

/**
 * Whether the drop keeps the list as the channel list would sort it: no other channel changes category (a
 * category dropped among another's channels), and no voice channel above a text one in its category.
 */
export function isValidDrop(
    rows: ChannelSettingsRow[],
    result: ChannelSettingsRow[],
    heldId: string,
): boolean {
    const parents = new Map(rows.map(row => [row.id, row.parentId]))
    const voiceSeen = new Set<string | null>()
    for (const row of result) {
        if (row.type !== 'channel') continue
        if (row.id !== heldId && parents.get(row.id) !== row.parentId)
            return false
        if (row.voice) voiceSeen.add(row.parentId)
        else if (voiceSeen.has(row.parentId)) return false
    }
    return true
}

/**
 * The valid slot nearest `slot` for the held row of `shown` at `from`, or `from` when none is. Slots in the
 * category the finger is over come first, so a voice channel held over text stays in its category.
 */
export function nearestValidSlot(
    rows: ChannelSettingsRow[],
    shown: ChannelSettingsRow[],
    from: number,
    slot: number,
): number {
    const heldId = shown[from]?.id ?? ''
    const parentAt = (over: number) =>
        moveRows(rows, shown, from, over).find(row => row.id === heldId)
            ?.parentId
    const wanted = parentAt(slot)
    const valid = (over: number, sameParent: boolean) =>
        over >= 0 &&
        over < shown.length &&
        (!sameParent || parentAt(over) === wanted) &&
        isValidDrop(rows, moveRows(rows, shown, from, over), heldId)
    for (const sameParent of [true, false])
        for (let distance = 0; distance < shown.length; distance++) {
            if (valid(slot - distance, sameParent)) return slot - distance
            if (valid(slot + distance, sameParent)) return slot + distance
        }
    return from
}

/**
 * The places to PATCH for `result`: the categories, and the channels of each category whose channels changed,
 * numbered from 0 in their new order. The held channel's new category goes with it. Unchanged places are left out.
 */
export function positionsAfterMove(
    channels: Channel[],
    rows: ChannelSettingsRow[],
    result: ChannelSettingsRow[],
): ChannelPosition[] {
    const byId = new Map(channels.map(channel => [channel.id, channel]))
    const groupOf = (list: ChannelSettingsRow[], key: string | null) =>
        list
            .filter(row =>
                key === CATEGORIES
                    ? row.type === 'category'
                    : row.type === 'channel' && row.parentId === key,
            )
            .map(row => row.id)
            .join(',')
    const keys = new Set<string | null>([
        CATEGORIES,
        ...result.map(row => row.parentId),
    ])
    const moves: ChannelPosition[] = []
    const before = new Map(rows.map(row => [row.id, row.parentId]))
    for (const key of keys) {
        if (groupOf(rows, key) === groupOf(result, key)) continue
        const group = groupOf(result, key).split(',').filter(Boolean)
        for (const [position, id] of group.entries()) {
            const channel = byId.get(id)
            const row = result.find(item => item.id === id)
            if (!channel || !row) continue
            const moved =
                row.type === 'channel' && before.get(id) !== row.parentId
            if (channel.position === position && !moved) continue
            moves.push(
                moved
                    ? { id, position, parent_id: row.parentId }
                    : { id, position },
            )
        }
    }
    return moves
}

/** The key of the categories' own order among the groups. */
const CATEGORIES = '#categories'

/** Whether the gateway has brought every `pending` place to the channels. */
export function hasLanded(
    channels: Record<string, Channel | undefined>,
    pending: ChannelPosition[],
): boolean {
    return pending.every(move => {
        const channel = channels[move.id]
        return (
            channel?.position === move.position &&
            (move.parent_id === undefined ||
                (channel.parent_id ?? null) === move.parent_id)
        )
    })
}

/** The overwrites by id, with @everyone's empty one when it has none (getSyncedPermissionOverwrites). */
function overwritesOf(channel: Channel, guildId: string) {
    const map = new Map<string, PermissionOverwrite>(
        (channel.permission_overwrites ?? []).map(overwrite => [
            overwrite.id,
            overwrite,
        ]),
    )
    if (!map.has(guildId))
        map.set(guildId, { id: guildId, type: 0, allow: '0', deny: '0' })
    return map
}

/** PermissionUtils.areChannelsLocked: whether the channel's overwrites are its category's. */
export function areChannelsLocked(
    channel: Channel,
    category: Channel | undefined,
    guildId: string,
): boolean {
    if (!category) return false
    const own = overwritesOf(channel, guildId)
    const theirs = overwritesOf(category, guildId)
    if (own.size !== theirs.size) return false
    for (const [id, overwrite] of own) {
        const other = theirs.get(id)
        if (
            !other ||
            BigInt(other.allow) !== BigInt(overwrite.allow) ||
            BigInt(other.deny) !== BigInt(overwrite.deny)
        )
            return false
    }
    return true
}

/**
 * GuildSettingsModalChannels' drop: whether to ask to sync a channel moved into `category`. Asked when it had no
 * category or was synced with its old one, and isn't synced with the new one.
 */
export function shouldAskSync(
    channel: Channel,
    oldCategory: Channel | undefined,
    category: Channel,
    guildId: string,
): boolean {
    if (areChannelsLocked(channel, category, guildId)) return false
    return (
        !channel.parent_id || areChannelsLocked(channel, oldCategory, guildId)
    )
}
