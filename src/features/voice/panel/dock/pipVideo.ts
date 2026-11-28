import { streamOwnerId } from '../../../../core/discord/streams'
import { useSession, useSessionStore } from '../../../../core/react'
import { membersStore } from '../../../../stores/members'
import { displayName, usersStore } from '../../../../stores/users'
import { rtcStore } from '../../rtc'
import { streamsStore } from '../../streams'
import type { Member } from '../../../../stores/members'
import type { User } from '../../../../stores/users'
import type { FocusTarget } from '../../rtc'

/** getParticipantUserKey: name length padded before appending the user id. */
const KEY_NAME_WIDTH = 32
const KEY_PAD = '!'

function hasCamera(
    userId: string,
    selfId: string,
    selfVideo: boolean,
    video: readonly string[],
): boolean {
    return userId === selfId ? selfVideo : video.includes(userId)
}

/**
 * Returns the first remote camera user id by ChannelRTCParticipants' `sortKey` (getParticipantUserKey): lowercase
 * display name padded to 32 chars with `!`, then user id.
 */
function pickFirstCamera(
    video: readonly string[],
    selfId: string,
    users: Record<string, User>,
    members: Record<string, Member> | undefined,
): string | null {
    let bestId: string | null = null
    let bestKey = ''
    for (const userId of video) {
        if (userId === selfId) continue
        const key =
            displayName(users[userId], members?.[userId]?.nick)
                .toLowerCase()
                .padEnd(KEY_NAME_WIDTH, KEY_PAD) + userId
        if (bestId === null || key < bestKey) {
            bestId = userId
            bestKey = key
        }
    }
    return bestId
}

/**
 * Returns the video the PIP shows, or null for the speaker preview (`VoicePanelPIPUtils.computePIPParticipantToShow`
 * and `calculatePIPState`):
 * 1. The focused camera or watched stream (own Go Live is excluded).
 * 2. A watched Go Live stream.
 * 3. An active speaker or last speaker whose camera is on.
 * 4. Our own camera.
 * 5. The first remote camera sorted by display name.
 */
export function usePipVideo(): FocusTarget | null {
    const session = useSession()
    const focusedKind = useSessionStore(
        rtcStore,
        state => state.focused?.kind ?? null,
    )
    const focusedUserId = useSessionStore(
        rtcStore,
        state => state.focused?.userId ?? null,
    )
    const selfVideo = useSessionStore(rtcStore, state => state.selfVideo)
    const lastSpeaker = useSessionStore(rtcStore, state => state.lastSpeaker)
    const guildId = useSessionStore(rtcStore, state => state.guildId)
    const speaking = useSessionStore(rtcStore, state => state.speaking)
    const video = useSessionStore(rtcStore, state => state.video)
    const watchedStreamOwner = useSessionStore(streamsStore, state =>
        !state.own && state.streamKey !== null && state.server !== null
            ? streamOwnerId(state.streamKey)
            : null,
    )
    const firstByUsers = useSessionStore(usersStore, state =>
        pickFirstCamera(
            video,
            session.userId,
            state.users,
            guildId
                ? session.get(membersStore).getState().members[guildId]
                : undefined,
        ),
    )
    const firstByMembers = useSessionStore(membersStore, state =>
        pickFirstCamera(
            video,
            session.userId,
            session.get(usersStore).getState().users,
            guildId ? state.members[guildId] : undefined,
        ),
    )
    if (focusedKind !== null && focusedUserId !== null) {
        if (focusedKind === 'stream' && focusedUserId === watchedStreamOwner)
            return { kind: 'stream', userId: focusedUserId }
        if (
            focusedKind === 'camera' &&
            hasCamera(focusedUserId, session.userId, selfVideo, video)
        )
            return { kind: 'camera', userId: focusedUserId }
    }
    if (watchedStreamOwner !== null)
        return { kind: 'stream', userId: watchedStreamOwner }
    const activeSpeaker = speaking.find(userId =>
        hasCamera(userId, session.userId, selfVideo, video),
    )
    if (activeSpeaker !== undefined)
        return { kind: 'camera', userId: activeSpeaker }
    if (
        lastSpeaker !== null &&
        hasCamera(lastSpeaker, session.userId, selfVideo, video)
    )
        return { kind: 'camera', userId: lastSpeaker }
    if (selfVideo) return { kind: 'camera', userId: session.userId }
    const firstRemote = firstByMembers ?? firstByUsers
    return firstRemote ? { kind: 'camera', userId: firstRemote } : null
}
