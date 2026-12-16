import {
    useNavigation,
    usePreventRemove,
    useRoute,
} from '@react-navigation/native'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../core/react'
import { ActivityIndicator } from '../../design/components/ActivityIndicator'
import { Button } from '../../design/components/buttons/Button'
import { NavigatorHeader } from '../../design/components/layout/NavigatorHeader'
import { RevealScrollView } from '../../design/components/layout/RevealScrollView'
import { HeaderSubmit } from '../../design/components/layout/SettingsScaffold'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { t } from '../../i18n'
import { PremiumType } from '../expressions/data/availability'
import { profileBackground } from '../userProfile/profileColors'
import { ProfileThemeScope } from '../userProfile/profileTheme'
import { useProfileView } from '../userProfile/useProfileView'
import { EditableHeader } from './EditableHeader'
import { ProfileSelectorRow } from './GuildFields'
import { ProfileForm } from './ProfileForm'
import { applyPending } from './pending'
import { useProfileForm } from './useProfileForm'
import type { EditProfileRouteParams } from './routes'

/** maybeShowDiscardChangesAlert: asks before unsaved changes are dropped. */
function confirmDiscard(hasChanges: boolean, onConfirm: () => void) {
    if (!hasChanges) return onConfirm()
    showConfirmModal({
        key: 'profile-discard-changes',
        title: t('profileEditor.discardTitle'),
        content: t('profileEditor.discardBody'),
        confirmText: t('profileEditor.discard'),
        cancelText: t('profileEditor.keepEditing'),
        onConfirm,
    })
}

/**
 * ProfileCustomizationSettingScreen: one profile at a time, the main one or a server's, picked in the row on top.
 * The route's server opens its profile. Picking another asks before unsaved changes are dropped.
 */
export function EditProfileScreen() {
    const navigation = useNavigation()
    const params = useRoute().params as EditProfileRouteParams | undefined
    const [guildId, setGuildId] = useState(params?.guildId)
    const form = useProfileForm(guildId)
    const [done, setDone] = useState(false)
    // useBlockNavigation: the back gesture and button ask first.
    usePreventRemove(form.hasChanges && !done, ({ data }) =>
        confirmDiscard(true, () => navigation.dispatch(data.action)),
    )
    // The screen closes once the save went through, after the guard above lets it.
    useEffect(() => {
        if (done) navigation.goBack()
    }, [done, navigation])
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('profileEditor.title')}
                onBack={() => navigation.goBack()}
                backgroundColor="BACKGROUND_BASE_LOWER"
                trailing={
                    <HeaderSubmit
                        label={t('profileEditor.save')}
                        enabled={form.hasChanges}
                        submitting={form.submitting}
                        onPress={async () => {
                            if (await form.save()) setDone(true)
                        }}
                    />
                }
            />
            <View style={styles.picker}>
                <ProfileSelectorRow
                    guildId={guildId}
                    onSelect={next =>
                        confirmDiscard(form.hasChanges, () => setGuildId(next))
                    }
                />
            </View>
            <EditorBody key={guildId ?? 'main'} guildId={guildId} form={form} />
        </View>
    )
}

/** The profile as it will look, over its theme's gradient, then the fields. */
function EditorBody({
    guildId,
    form,
}: {
    guildId: string | undefined
    form: ReturnType<typeof useProfileForm>
}) {
    const session = useSession()
    const { theme } = useUnistyles()
    const view = useProfileView(session.userId, guildId)
    const { saved, profile, user } = form
    // canUsePremiumProfileCustomization.
    const canCustomize = user?.premium_type === PremiumType.NITRO
    // The native bio field holds its own text: it restarts on a refetched bio, never over typed text.
    const [bioKey, setBioKey] = useState(saved?.bio)
    if (saved && form.pending.bio === undefined && saved.bio !== bioKey)
        setBioKey(saved.bio)
    if (!view || !saved || !profile)
        return form.loadFailed ? (
            <View style={styles.loading}>
                <Button
                    variant="secondary"
                    text={t('chat.retry')}
                    onPress={form.retryLoad}
                />
            </View>
        ) : (
            <ActivityIndicator style={styles.loading} />
        )
    const themeColors = applyPending(view, form.pending).themeColors
    return (
        // The gradient sits on a View, which draws it where a ScrollView does not.
        <View
            style={[
                styles.body,
                themeColors ? profileBackground(themeColors) : undefined,
            ]}
        >
            <RevealScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
            >
                <ProfileThemeScope colors={themeColors}>
                    <EditableHeader
                        view={view}
                        form={form}
                        canCustomize={canCustomize}
                        background={theme.colors.BACKGROUND_BASE_LOWER}
                    />
                    <ProfileForm
                        key={bioKey}
                        view={view}
                        form={form}
                        saved={saved}
                        canCustomize={canCustomize}
                    />
                </ProfileThemeScope>
            </RevealScrollView>
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    container: {
        flex: 1,
        backgroundColor: theme.colors.BACKGROUND_BASE_LOWER,
    },
    picker: {
        paddingHorizontal: theme.space.PX_16,
        paddingVertical: theme.space.PX_12,
    },
    // Rounded on top, as a sheet, so the banner isn't cut off square.
    body: {
        flex: 1,
        borderTopLeftRadius: theme.radii.lg,
        borderTopRightRadius: theme.radii.lg,
        overflow: 'hidden',
    },
    content: { paddingBottom: runtime.insets.bottom + theme.space.PX_32 },
    loading: { marginTop: theme.space.PX_32, alignItems: 'center' },
}))
