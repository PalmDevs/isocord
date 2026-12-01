import { CreateServerScreen } from './CreateServerScreen'
import { JoinServerScreen } from './JoinServerScreen'
import type { Feature } from '../../core/feature'

/** Adding a server: joining one with an invite, or creating one. */
export const joinServerFeature: Feature = {
    name: 'joinServer',
    screens: {
        joinServer: JoinServerScreen,
        createServer: CreateServerScreen,
    },
}
