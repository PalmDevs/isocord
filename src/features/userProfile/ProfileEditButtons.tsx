import { Button } from '../../design/components/buttons/Button'
import { Stack } from '../../design/components/layout/Stack'
import { hideAllActionSheets } from '../../design/components/sheets/sheetStore'
import { t } from '../../i18n'
import { openEditProfile } from '../profileEditor/routes'

/**
 * UserProfileContent's EditSection on your own profile: Edit Profile, or in a server Edit Main Profile above Edit
 * Per-server Profile. Both close the sheets first.
 */
export function ProfileEditButtons({
    guildId,
}: {
    guildId: string | undefined
}) {
    const edit = (target?: string) => {
        hideAllActionSheets()
        openEditProfile(target)
    }
    return (
        <Stack spacing={8}>
            <Button
                grow
                variant="primary"
                icon="PencilIcon"
                text={t(
                    guildId
                        ? 'userProfile.editMainProfile'
                        : 'userProfile.editProfile',
                )}
                onPress={() => edit()}
            />
            {guildId && (
                <Button
                    grow
                    variant="primary"
                    icon="PencilIcon"
                    text={t('userProfile.editGuildProfile')}
                    onPress={() => edit(guildId)}
                />
            )}
        </Stack>
    )
}
