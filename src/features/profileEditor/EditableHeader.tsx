import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { IconButton } from '../../design/components/buttons/IconButton'
import { RipplePressable } from '../../design/components/buttons/RipplePressable'
import { openActionSheet } from '../../design/components/sheets/sheetStore'
import { Text } from '../../design/components/Text'
import { t } from '../../i18n'
import { PROFILE_SHEET_KEY } from '../userProfile/constants'
import { ProfileHeader } from '../userProfile/ProfileHeader'
import { UserProfileSheet } from '../userProfile/UserProfileSheet'
import { showAvatarSheet, showBannerSheet } from './imageSheets'
import { applyPending, hasOwnAvatar, hasOwnBanner } from './pending'
import type { ProfileView } from '../userProfile/useProfileView'
import type { PendingProfile } from './pending'
import type { ProfileForm } from './useProfileForm'

/**
 * UserProfileEditForm's EditUserProfileBanner and avatar: the profile's header with the pending changes. The banner
 * and its pencil open the banner sheet, the avatar opens the avatar sheet.
 */
export function EditableHeader({
    view,
    form,
    canCustomize,
    background,
}: {
    /** The saved profile, as the profile sheet draws it. */
    view: ProfileView
    form: ProfileForm
    /** canUsePremiumProfileCustomization. */
    canCustomize: boolean
    background: string
}) {
    const { pending, update } = form
    const shown = applyPending(view, pending)
    const guild = view.guildId !== undefined
    // A server banner or avatar needs Nitro. The main avatar and banner colour do not.
    const canEdit = !guild || canCustomize
    const editBanner = () =>
        showBannerSheet({
            hasBanner: hasOwnBanner(view, pending),
            canUpload: canCustomize,
            accentColor: guild ? undefined : (shown.accentColor ?? 0),
            guild,
            onBanner: banner => update({ banner }),
            onAccentColor: accentColor => update({ accentColor }),
        })
    return (
        <ProfileHeader
            view={shown}
            background={background}
            onPressBanner={canEdit ? editBanner : undefined}
            avatarEditable={canEdit}
            onPressAvatar={
                canEdit
                    ? () =>
                          showAvatarSheet({
                              hasAvatar: hasOwnAvatar(view, pending),
                              onChange: avatar => update({ avatar }),
                          })
                    : undefined
            }
            action={
                <View style={styles.actions}>
                    <PreviewButton view={view} pending={pending} />
                    {canEdit && (
                        <IconButton
                            icon="PencilIcon"
                            variant="secondary-overlay"
                            size="sm"
                            accessibilityLabel={t(
                                guild
                                    ? 'profileEditor.changeGuildBanner'
                                    : 'profileEditor.changeProfileBanner',
                            )}
                            onPress={editBanner}
                        />
                    )}
                </View>
            }
        />
    )
}

/** ProfilePreviewButton: the profile sheet with the pending changes drawn in. */
function PreviewButton({
    view,
    pending,
}: {
    view: ProfileView
    pending: PendingProfile
}) {
    return (
        <RipplePressable
            accessibilityRole="button"
            onPress={() =>
                openActionSheet(
                    PROFILE_SHEET_KEY,
                    <UserProfileSheet
                        userId={view.user.id}
                        guildId={view.guildId}
                        transform={shown => applyPending(shown, pending)}
                    />,
                    { theme: null, buttonTheme: null },
                )
            }
            style={styles.preview}
        >
            <Text variant="text-sm/semibold" color="TEXT_OVERLAY_LIGHT">
                {t('profileEditor.previewProfile')}
            </Text>
        </RipplePressable>
    )
}

const styles = StyleSheet.create(theme => ({
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    preview: {
        justifyContent: 'center',
        minHeight: theme.space.PX_32,
        paddingHorizontal: theme.space.PX_12,
        borderRadius: theme.radii.round,
        overflow: 'hidden',
        backgroundColor:
            theme.colors.CONTROL_OVERLAY_SECONDARY_BACKGROUND_DEFAULT,
    },
}))
