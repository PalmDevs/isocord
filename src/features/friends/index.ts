import { AddByUsernameScreen } from './AddByUsernameScreen'
import { AddFriendsScreen } from './AddFriendsScreen'
import { FriendRequestsScreen } from './FriendRequestsScreen'
import type { Feature } from '../../core/feature'

/** Adding friends: an invite, a username, and the requests received and sent. */
export const friendsFeature: Feature = {
    name: 'friends',
    screens: {
        addFriends: AddFriendsScreen,
        addByUsername: AddByUsernameScreen,
        friendRequests: FriendRequestsScreen,
    },
}
