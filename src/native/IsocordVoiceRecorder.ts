import { NitroModules } from 'react-native-nitro-modules'
import type {
    IsocordVoiceRecorder,
    VoiceRecording,
} from './specs/IsocordVoiceRecorder.nitro'

export type { VoiceRecording }

export default NitroModules.createHybridObject<IsocordVoiceRecorder>(
    'IsocordVoiceRecorder',
)
