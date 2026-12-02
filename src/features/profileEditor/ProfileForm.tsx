import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MAX_NICKNAME_LENGTH } from '../../core/discord/guild'
import {
    BIO_MAX_LENGTH,
    DISPLAY_NAME_MAX_LENGTH,
    PRONOUNS_MAX_LENGTH,
} from '../../core/discord/profile'
import { TextInput } from '../../design/components/inputs/TextInput'
import { t } from '../../i18n'
import { displayName } from '../../stores/users'
import { ProfileIdentity } from '../userProfile/UserProfile'
import { BioInput } from './BioInput'
import { ServerTagField } from './GuildFields'
import { applyPending } from './pending'
import { ThemeColorsField } from './ThemeColorsField'
import type { ProfileView } from '../userProfile/useProfileView'
import type { SavedFields } from './pending'
import type { ProfileForm as Form } from './useProfileForm'

/**
 * UserProfileEditForm and GuildProfileEditForm under the header: the name and pronouns as they will show, then the
 * fields. Without Nitro a server profile has its nickname only, and the main profile has no theme.
 */
export function ProfileForm({
    view,
    form,
    saved,
    canCustomize,
}: {
    view: ProfileView
    form: Form
    saved: SavedFields
    canCustomize: boolean
}) {
    const { pending, update, errors, submitting } = form
    const guild = view.guildId !== undefined
    const editable = !submitting
    const shown = applyPending(view, pending)
    return (
        <View style={styles.form}>
            <ProfileIdentity view={shown} />
            <TextInput
                label={t(
                    guild
                        ? 'profileEditor.serverNickname'
                        : 'profileEditor.displayName',
                )}
                value={pending.name ?? saved.name}
                // The name shown when the field is empty.
                placeholder={
                    guild ? displayName(view.user) : view.user.username
                }
                maxLength={
                    guild ? MAX_NICKNAME_LENGTH : DISPLAY_NAME_MAX_LENGTH
                }
                errorMessage={errors.name}
                editable={editable}
                onChangeText={name => update({ name })}
            />
            {(!guild || canCustomize) && (
                <>
                    <TextInput
                        label={t('profileEditor.pronouns')}
                        description={
                            guild
                                ? t('profileEditor.pronounsGuildHint')
                                : undefined
                        }
                        value={pending.pronouns ?? saved.pronouns}
                        maxLength={PRONOUNS_MAX_LENGTH}
                        autoCorrect={false}
                        spellCheck={false}
                        errorMessage={errors.pronouns}
                        editable={editable}
                        onChangeText={pronouns => update({ pronouns })}
                    />
                    <BioInput
                        label={t('profileEditor.bio')}
                        description={
                            guild ? t('profileEditor.bioGuildHint') : undefined
                        }
                        initialValue={saved.bio}
                        maxLength={BIO_MAX_LENGTH}
                        errorMessage={errors.bio}
                        editable={editable}
                        onChange={bio => update({ bio })}
                    />
                </>
            )}
            {canCustomize && (
                <ThemeColorsField
                    colors={
                        pending.themeColors === undefined
                            ? saved.themeColors
                            : (pending.themeColors ?? undefined)
                    }
                    onChange={themeColors => update({ themeColors })}
                />
            )}
            {!guild && (
                <ServerTagField
                    primaryGuild={
                        pending.primaryGuild === undefined
                            ? view.user.primary_guild
                            : pending.primaryGuild
                    }
                    onChange={primaryGuild => update({ primaryGuild })}
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    form: {
        paddingTop: theme.space.PX_48,
        paddingHorizontal: theme.space.PX_16,
        gap: theme.space.PX_24,
    },
}))
