import { ActivityType } from '../../core/discord/activity'
import { ChannelType } from '../../core/discord/channelType'
import { RelationshipType } from '../../core/discord/relationships'
import { channelsStore } from '../../stores/channels/channels'
import { relationshipsStore } from '../../stores/relationships'
import { forward } from './forward'
import type { Session } from '../../core/session'
import type { PresenceUpdate } from '../../stores/presences'

const presenceId = (presence: PresenceUpdate) =>
    presence.user?.id ?? presence.user_id

/** A presence without what status notifications don't read (RawPresence in GatewayModels.kt). */
const statusOf = (presence: PresenceUpdate) => ({
    user_id: presenceId(presence),
    status: presence.status,
    activities: (presence.activities ?? []).filter(
        activity => activity.type === ActivityType.CUSTOM_STATUS,
    ),
    /** Orders the per-server copies of a presence. */
    processed_at_timestamp: presence.processed_at_timestamp,
})

/** The DM open with a user. */
function directMessageOf(session: Session, userId: string): string | undefined {
    const { channels, privateIds } = session.get(channelsStore).getState()
    return privateIds.find(id => {
        const channel = channels[id]
        return (
            channel?.type === ChannelType.DM &&
            channel.recipient_ids?.[0] === userId
        )
    })
}

/**
 * Returns whether a presence is of a friend and its custom status, being online at all, or having a timestamp differs
 * from the last one asked about. A presence repeats for every shared server and changes with every game.
 */
export function createStatusFilter(isFriend: (userId: string) => boolean) {
    const last = new Map<string, string>()
    const changed = (presence: PresenceUpdate): boolean => {
        const id = presenceId(presence)
        if (!id || !isFriend(id)) return false
        const { status, activities } = statusOf(presence)
        const [custom] = activities
        const state = JSON.stringify([
            status === 'offline',
            // A session of theirs connecting, which quiets the changes after it (NotificationState.onPresence).
            presence.processed_at_timestamp == null,
            custom?.state,
            custom?.emoji?.id,
            custom?.emoji?.name,
        ])
        if (last.get(id) === state) return false
        last.set(id, state)
        return true
    }
    /**
     * Forgets what it saw, for a session that starts over: a status learned before it is not news. Native forgets
     * its own at READY (NotificationState.forgetStatuses).
     */
    const forget = () => last.clear()
    return { changed, forget }
}

/** Forwards friends' custom statuses, which native tells changes from (NotificationState.onPresence). */
export function forwardStatuses(session: Session): Array<() => void> {
    const { dispatch } = session.gateway
    const { changed, forget } = createStatusFilter(
        id =>
            session.get(relationshipsStore).getState().byId[id]?.type ===
            RelationshipType.FRIEND,
    )
    const onFriends = (ready: {
        merged_presences?: { friends?: PresenceUpdate[] }
    }) => {
        const friends = (ready.merged_presences?.friends ?? []).filter(changed)
        if (friends.length === 0) return
        void forward(
            session,
            'READY_SUPPLEMENTAL',
            { merged_presences: { friends: friends.map(statusOf) } },
            {},
        )
    }
    return [
        // A session starting over learns its first presences without news (NotificationState.forgetStatuses).
        dispatch.on('ISOCORD_READY_START', forget),
        dispatch.on('READY', forget),
        dispatch.on('ISOCORD_READY_SUPPLEMENTAL_FRIENDS_BATCH', onFriends),
        dispatch.on('READY_SUPPLEMENTAL', onFriends),
        dispatch.on('PRESENCE_UPDATE', presence => {
            if (!changed(presence)) return
            const id = presenceId(presence) ?? ''
            void forward(session, 'PRESENCE_UPDATE', statusOf(presence), {
                channelId: directMessageOf(session, id),
                userIds: [id],
            })
        }),
    ]
}
