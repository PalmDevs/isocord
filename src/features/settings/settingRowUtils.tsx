import { useStore } from 'zustand'
import { useSession, useSessionStore } from '../../core/react'
import { TableRowTrailingText } from '../../design/components/table/TableRow'
import { themeStore } from '../../design/tokens'
import { chatGesturesStore } from '../../stores/settings/chatGestures'
import { settingsStore } from '../../stores/settings/settingsStore'
import { useFriendNicknamesInServers } from '../names/friendNicknames'
import { systemNotificationsStore } from '../systemNotifications'
import { voiceSettingsStore } from '../voice/settings/voiceSettings'
import { useNotificationAccountId } from './NotificationAccountPicker'
import { useSettingSearchStore } from './search'
import type { SettingContext } from './config'

export const trailingText = (text: string | undefined) =>
    text ? <TableRowTrailingText text={text} /> : undefined

export function useSettingContext(): SettingContext {
    const session = useSession()
    const settings = useSessionStore(settingsStore, state => state)
    const themeState = useStore(themeStore)
    const systemNotifications = useStore(systemNotificationsStore)
    const notificationAccountId = useNotificationAccountId()
    const chatGestures = useStore(chatGesturesStore)
    const voice = useStore(voiceSettingsStore)
    const friendNicknamesInServers = useFriendNicknamesInServers()
    return {
        session,
        settings,
        themeState,
        systemNotifications,
        notificationAccountId,
        chatGestures,
        friendNicknamesInServers,
        voice,
    }
}

export const clearSelected = () =>
    useSettingSearchStore.setState({ selected: null })
