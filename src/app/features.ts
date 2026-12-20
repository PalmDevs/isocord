import { registerFeature } from '../core/feature'
import { accountsFeature } from '../features/accounts'
import { alertsFeature } from '../features/alerts'
import { callsFeature } from '../features/calls'
import { captchaFeature } from '../features/captcha'
import { channelBrowserFeature } from '../features/channelBrowser'
import { channelFollowingFeature } from '../features/channelFollowing'
import { channelSettingsFeature } from '../features/channelSettings'
import { debugLogsFeature } from '../features/debugLogs'
import { expressionsFeature } from '../features/expressions'
import { filePreviewFeature } from '../features/filePreview'
import { forumPostFeature } from '../features/forum/create'
import { friendsFeature } from '../features/friends'
import { inAppNotificationsFeature } from '../features/inAppNotifications'
import { integrationSettingsFeature } from '../features/integrationSettings'
import { interactionModalFeature } from '../features/interactionModal'
import { inviteFeature } from '../features/invite'
import { joinServerFeature } from '../features/joinServer'
import { mediaViewerFeature } from '../features/mediaViewer'
import { mfaFeature } from '../features/mfa'
import { newMessageFeature } from '../features/newMessage'
import { onboardingFeature } from '../features/onboarding'
import { perfFeature } from '../features/perf'
import { profileEditorFeature } from '../features/profileEditor'
import { globalSearchFeature } from '../features/search/global'
import { serverSettingsFeature } from '../features/serverSettings'
import { systemNotificationsFeature } from '../features/systemNotifications'
import { onlineStatusFeature } from '../features/userProfile/onlineStatus/feature'
import { voiceFeature } from '../features/voice/feature'
import { voiceMessagesFeature } from '../features/voiceMessages'
import '../features/expressions/picker'
import '../features/upload/composerSlots'
import { GalleryPageScreen } from '../features/gallery/GalleryPageScreen'
import { GalleryScreen } from '../features/gallery/GalleryScreen'
import { serversUiStore } from '../features/servers/store'
import { settingsFeature } from '../features/settings'
import { shareFeature } from '../features/share'
import { sheetsFeature } from '../features/sheets'
import { toastsFeature } from '../features/toasts'
import { registerProfileSheet } from '../features/userProfile/openProfileSheet'
import { UserProfileSheet } from '../features/userProfile/UserProfileSheet'
import { storesFeature } from '../stores'

registerProfileSheet(UserProfileSheet)

// Built-in features, in registration order. External plugins will register the same way.
registerFeature(storesFeature)
registerFeature({ name: 'servers', stores: [serversUiStore] })
registerFeature(expressionsFeature)
registerFeature(captchaFeature)
registerFeature(mfaFeature)
registerFeature(accountsFeature)
registerFeature(globalSearchFeature)
registerFeature(settingsFeature)
registerFeature(channelBrowserFeature)
registerFeature(channelSettingsFeature)
registerFeature(serverSettingsFeature)
registerFeature(integrationSettingsFeature)
registerFeature(channelFollowingFeature)
registerFeature(profileEditorFeature)
registerFeature(onlineStatusFeature)
registerFeature(debugLogsFeature)
registerFeature(filePreviewFeature)
registerFeature(friendsFeature)
registerFeature(inviteFeature)
registerFeature(joinServerFeature)
registerFeature(newMessageFeature)
registerFeature(forumPostFeature)
registerFeature(interactionModalFeature)
registerFeature(onboardingFeature)
registerFeature(shareFeature)
registerFeature(voiceMessagesFeature)
// Before the viewer, alerts, sheets and toasts, which all draw over the voice dock and panel.
registerFeature(voiceFeature)
registerFeature(callsFeature)
// Before alerts, sheets and toasts, which open over the viewer (reactions, the reaction picker).
registerFeature(mediaViewerFeature)
registerFeature(alertsFeature)
registerFeature(sheetsFeature)
registerFeature(inAppNotificationsFeature)
registerFeature(systemNotificationsFeature)
// Last, so toasts draw above alerts, sheets and in-app notifications.
registerFeature(toastsFeature)
// After toasts, so the overlay's numbers stay visible over everything.
registerFeature(perfFeature)
registerFeature({
    name: 'gallery',
    screens: { gallery: GalleryScreen, galleryPage: GalleryPageScreen },
})
