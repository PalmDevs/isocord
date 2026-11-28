import { useEffect, useState } from 'react'
import { useSession, useSessionStore } from '../../../core/react'
import { IconButton } from '../../../design/components/buttons/IconButton'
import { t } from '../../../i18n'
import { setVideo } from '../actions'
import { useCameras } from '../cameras'
import { useActiveCamera } from '../devices/cameras'
import { rtcStore } from '../rtc'
import { setVoiceSetting } from '../settings/voiceSettings'
import type { CameraChip } from './CameraChip'

/** Camera button for PIP. See {@link CameraChip} */
export function CameraButton({ grow = false }: { grow?: boolean }) {
    const session = useSession()
    const selfVideo = useSessionStore(rtcStore, state => state.selfVideo)
    const cameras = useCameras() ?? []
    const active = useActiveCamera(cameras)
    const [cameraIndex, setCameraIndex] = useState(() => {
        if (!active) return -1
        return cameras.findIndex(camera => camera.id === active.id)
    })

    useEffect(() => {
        setVoiceSetting('camera', cameras[cameraIndex] ?? null)
    }, [cameraIndex, cameras])

    return (
        <IconButton
            size="md"
            grow={grow}
            variant={selfVideo ? 'primary' : 'secondary'}
            icon={selfVideo ? 'VideoIcon' : 'VideoSlashIcon'}
            accessibilityLabel={
                selfVideo ? t('voice.cameraOff') : t('voice.cameraOn')
            }
            onPress={() => setVideo(session, !selfVideo)}
            onLongPress={() =>
                setCameraIndex((cameraIndex + 1) % cameras.length)
            }
        />
    )
}
