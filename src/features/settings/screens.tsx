import { useEffect } from 'react'
import { useStore } from 'zustand'
import { accountsStore } from '../../core/accounts'
import { useSession } from '../../core/react'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import {
    DEFAULT_FONT_SCALE_STATE,
    fontScaleStore,
    saveFontScale,
} from './fontScale'
import {
    NotificationAccountHeader,
    setNotificationAccount,
    useNotificationAccountId,
} from './NotificationAccountPicker'
import { SearchableSettingsScreen, SettingsScreen } from './SettingsList'

// SettingsOverviewScreen's getOverviewSettings, with only the settings Isocord implements.
export function SettingsOverviewScreen() {
    return (
        <SearchableSettingsScreen
            title={t('settings.title')}
            sections={[
                {
                    label: t('settings.appSettings'),
                    settings: [
                        'VOICE',
                        'APPEARANCE',
                        'ACCESSIBILITY',
                        'CHAT',
                        'NOTIFICATIONS',
                        'ADVANCED',
                    ],
                },
                { settings: ['MANAGE_ACCOUNTS', 'LOGOUT'] },
                {
                    label: t('settings.developerSettings'),
                    settings: ['APP_VERSION', 'VIEW_DEBUG_LOGS', 'PERFORMANCE'],
                },
                {
                    label: t('settings.staffSettings'),
                    settings: ['DESIGN_SYSTEMS'],
                },
            ]}
        />
    )
}

/**
 * SettingsAppearanceScreen's useFontScalingData: a Save button in the header while the picked zoom level differs from
 * the saved one. Leaving the screen drops an unsaved pick.
 */
function FontScaleSaveButton() {
    const fontScale = useStore(fontScaleStore, state => state.fontScale)
    const persisted = useStore(
        fontScaleStore,
        state => state.persistedFontScale,
    )
    useEffect(() => () => fontScaleStore.setState(DEFAULT_FONT_SCALE_STATE), [])
    if (fontScale === persisted) return null
    return (
        <RipplePressable
            borderless
            radius={24}
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => saveFontScale(fontScale)}
        >
            <Text variant="body-md/medium" color="TEXT_BRAND">
                {t('settings.save')}
            </Text>
        </RipplePressable>
    )
}

// SettingsAppearanceScreen's getAppearanceSettings: the Theme section, its single picker a radio group of its own,
// and the Zoom level section, without Classic chat text size.
export function SettingsAppearanceScreen() {
    return (
        <SettingsScreen
            title={t('settings.appearance')}
            trailing={<FontScaleSaveButton />}
            sections={[
                {
                    label: t('settings.theme'),
                    settings: [
                        'SAME_AS_DEVICE_THEME',
                        'LIGHT_MODE_THEME_PICKER',
                        'DARK_MODE_THEME_PICKER',
                    ],
                },
                { settings: ['APPEARANCE_THEME_PICKER'] },
                {
                    label: t('settings.zoomLevel'),
                    settings: ['ANDROID_FONT_SCALE'],
                },
            ]}
        />
    )
}

// SettingsAppearanceLightModeThemePickerScreen
export function SettingsAppearanceLightModeScreen() {
    return (
        <SettingsScreen
            title={t('settings.theme.lightMode')}
            sections={[{ settings: ['LIGHT_MODE_THEME'] }]}
        />
    )
}

// SettingsAppearanceDarkModeThemePickerScreen
export function SettingsAppearanceDarkModeScreen() {
    return (
        <SettingsScreen
            title={t('settings.theme.darkMode')}
            sections={[{ settings: ['DARK_MODE_THEME'] }]}
        />
    )
}

// SettingsAccessibilityScreen's getAccessibilitySettingScreen: the animated emoji section.
export function SettingsAccessibilityScreen() {
    return (
        <SettingsScreen
            title={t('settings.accessibility')}
            sections={[{ settings: ['ANIMATE_EMOJI'] }]}
        />
    )
}

// SettingsChatScreen's getChatSettings: the Gestures section, plus Isocord's copy gestures, voice message button and
// friend nicknames in servers.
export function SettingsChatScreen() {
    return (
        <SettingsScreen
            title={t('settings.chat')}
            sections={[
                {
                    label: t('settings.gestures'),
                    settings: [
                        'SWIPE_RIGHT_TO_LEFT',
                        'TAP_INLINE_CODE_TO_COPY',
                        'HOLD_EMBED_TO_COPY',
                    ],
                },
                {
                    settings: [
                        'VOICE_MESSAGE_BUTTON',
                        'FRIEND_NICKNAMES_IN_SERVERS',
                    ],
                },
            ]}
        />
    )
}

// SwipeRightToLeftScreen (UserSettingsSwipeRightToLeft).
export function SettingsSwipeRightToLeftScreen() {
    return (
        <SettingsScreen
            title={t('settings.swipeRightToLeft')}
            sections={[{ settings: ['CHAT_GESTURES'] }]}
        />
    )
}

function useNonActiveNotificationAccountLabel(): string | undefined {
    const session = useSession()
    const selectedId = useNotificationAccountId()
    const username = useStore(
        accountsStore,
        state =>
            state.accounts.find(account => account.id === selectedId)?.username,
    )
    return selectedId !== session.userId ? username : undefined
}

// SettingsNotificationScreen's getNotificationSettings: account picker, In-app and System notifications sections.
export function SettingsNotificationsScreen() {
    useEffect(() => () => setNotificationAccount(null), [])
    return (
        <SettingsScreen
            title={t('settings.notifications')}
            header={<NotificationAccountHeader />}
            sections={[
                {
                    label: t('settings.inAppNotifications.section'),
                    settings: ['IN_APP_NOTIFICATIONS', 'NEW_UNREADS'],
                },
                {
                    label: t('settings.systemNotifications.section'),
                    settings: [
                        'SYSTEM_NOTIFICATIONS',
                        'PUSH_NOTIFICATIONS',
                        'ANDROID_MESSAGE_NOTIFICATIONS',
                    ],
                },
                // buildOverviewCategoriesSection
                {
                    label: t('settings.notifyMeAbout'),
                    settings: [
                        'NOTIF_REALTIME',
                        'NOTIF_CATEGORY_SOCIAL',
                        'NOTIF_CATEGORY_SERVER',
                        'NOTIF_CATEGORY_OTHER',
                    ],
                },
            ]}
        />
    )
}

// RedesignSettingsRealtimeScreen and the Category Social, Server and Other screens.
export function SettingsNotifRealtimeScreen() {
    const label = useNonActiveNotificationAccountLabel()
    return (
        <SettingsScreen
            title={t('systemNotifications.groupRealtime')}
            sections={[{ label, settings: ['NOTIF_CALLS'] }]}
        />
    )
}

export function SettingsNotifSocialScreen() {
    const label = useNonActiveNotificationAccountLabel()
    return (
        <SettingsScreen
            title={t('systemNotifications.groupSocial')}
            sections={[
                {
                    label,
                    settings: [
                        'NOTIF_DIRECT_MESSAGES',
                        'NOTIF_FRIEND_REQUESTS',
                        'NOTIF_STATUSES',
                    ],
                },
                {
                    settings: ['NOTIF_REACTIONS'],
                    subLabel:
                        label &&
                        t('settings.notifications.switchAccountRequired'),
                },
            ]}
        />
    )
}

export function SettingsNotifServerScreen() {
    const label = useNonActiveNotificationAccountLabel()
    return (
        <SettingsScreen
            title={t('systemNotifications.groupServer')}
            sections={[
                {
                    label,
                    settings: ['NOTIF_MESSAGES', 'NOTIF_FORUM', 'NOTIF_EVENTS'],
                },
            ]}
        />
    )
}

export function SettingsNotifOtherScreen() {
    const label = useNonActiveNotificationAccountLabel()
    return (
        <SettingsScreen
            title={t('systemNotifications.groupOther')}
            sections={[{ label, settings: ['NOTIF_SYSTEM_MESSAGES'] }]}
        />
    )
}

// SettingsAdvancedScreen's getAdvancedSettings: the General section.
export function SettingsAdvancedScreen() {
    return (
        <SettingsScreen
            title={t('settings.advanced')}
            sections={[
                {
                    label: t('settings.general'),
                    settings: ['DEVELOPER_MODE'],
                    subLabel: t('settings.developerMode.description'),
                },
            ]}
        />
    )
}

/**
 * SettingsVoiceScreen's getVoiceSettings: Input, Output, Soundboard, Overlay, Noise Suppression, Voice Processing and
 * Stream Previews. Left out: Stream volume, sidechain compression, Advanced Voice Activity and video
 * backgrounds. Added: input volume, the mic, output and camera pickers, and Android call integration in its own section.
 */
export function SettingsVoiceScreen() {
    return (
        <SettingsScreen
            title={t('voice.settings.title')}
            sections={[
                {
                    label: t('voice.settings.input'),
                    settings: [
                        'AUDIO_INPUT',
                        'INPUT_MODE',
                        'AUTO_VOICE_SENSITIVITY',
                        'VOICE_SENSITIVITY',
                        'INPUT_VOLUME',
                    ],
                },
                {
                    label: t('voice.settings.output'),
                    settings: ['AUDIO_OUTPUT', 'OUTPUT_VOLUME'],
                },
                { settings: ['CAMERA'] },
                {
                    label: t('voice.settings.soundboard'),
                    settings: ['SOUNDBOARD_VOLUME'],
                },
                {
                    label: t('voice.settings.overlay'),
                    settings: ['ANDROID_MOBILE_OVERLAY'],
                },
                { settings: ['NOISE_SUPPRESSION'] },
                {
                    label: t('voice.settings.voiceProcessing'),
                    settings: ['ECHO_CANCELLATION', 'AUTOMATIC_GAIN_CONTROL'],
                },
                {
                    label: t('voice.settings.streamPreviews'),
                    settings: ['DISABLE_STREAM_PREVIEWS'],
                },
                { settings: ['ANDROID_CALL_INTEGRATION'] },
            ]}
        />
    )
}
