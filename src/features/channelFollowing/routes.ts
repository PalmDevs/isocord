import { navigateRoot } from '../../core/rootNavigation'

/** The root stack route of NewChannelFollower. */
export const FOLLOW_CHANNEL_ROUTE = 'followChannel'

export interface FollowChannelParams {
    /** The announcement channel to follow. */
    channelId: string
}

/** showChannelFollowingActionSheet: picks where an announcement channel's updates go. */
export const openFollowChannel = (channelId: string) =>
    navigateRoot(FOLLOW_CHANNEL_ROUTE, {
        channelId,
    } satisfies FollowChannelParams)
