import { Platform } from 'react-native'
import { NitroModules } from 'react-native-nitro-modules'
import type { FieldEdgeKey, IsocordKeys } from './specs/IsocordKeys.nitro'

export type { FieldEdgeKey, IsocordKeys }

export default Platform.OS === 'android'
    ? NitroModules.createHybridObject<IsocordKeys>('IsocordKeys')
    : null
