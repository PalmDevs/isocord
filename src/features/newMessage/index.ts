import { NewGroupScreen } from './NewGroupScreen'
import { NewMessageScreen } from './NewMessageScreen'
import type { Feature } from '../../core/feature'

/** Starting a DM or a group DM. */
export const newMessageFeature: Feature = {
    name: 'newMessage',
    screens: {
        newMessage: NewMessageScreen,
        newGroup: NewGroupScreen,
    },
}
