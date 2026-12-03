import { FollowChannelScreen } from './FollowChannelScreen'
import { FOLLOW_CHANNEL_ROUTE } from './routes'
import type { Feature } from '../../core/feature'

export { openFollowChannel } from './routes'

/** The channel_following module: following an announcement channel into a channel of one's own server. */
export const channelFollowingFeature: Feature = {
    name: 'channelFollowing',
    screens: { [FOLLOW_CHANNEL_ROUTE]: FollowChannelScreen },
}
