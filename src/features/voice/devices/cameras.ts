import { useStore } from 'zustand/react'
import { cameraStore, sameCamera } from '../cameras'
import { voiceSettingsStore } from '../settings/voiceSettings'
import type { CameraDevice } from '../../../native/voiceTypes'

/** Returns the camera in use, else the one video would start on: the remembered one, else the front one. */
export function useActiveCamera(cameras: readonly CameraDevice[]) {
    const current = useStore(cameraStore, state => state.current)
    const remembered = useStore(voiceSettingsStore, state => state.camera)
    return (
        current ??
        cameras.find(camera => sameCamera(camera, remembered)) ??
        cameras.find(camera => camera.facing === 'front') ??
        null
    )
}
