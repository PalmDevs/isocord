import { useState } from 'react'
import { MAX_FRIEND_NICKNAME_LENGTH } from '../../core/discord/relationships'
import { useSession } from '../../core/react'
import { TextField } from '../../design/components/inputs/TextField'
import {
    AlertActionButton,
    AlertActions,
    AlertModal,
} from '../../design/components/modals/AlertModal'
import { openAlert } from '../../design/components/modals/alertStore'
import { showToast } from '../../design/components/overlays/toastStore'
import { t } from '../../i18n'
import { setFriendNickname } from '../../stores/relationships'

const ALERT_KEY = 'friend-nickname'

/**
 * AddFriendNicknameModal, as an alert over the profile sheet: a field for the friend's nickname.
 * Saving it empty clears the nickname. `name` is the user's own name, shown as the placeholder.
 */
export function openFriendNicknameAlert(
    userId: string,
    nickname: string | undefined,
    name: string,
): void {
    openAlert(
        ALERT_KEY,
        <FriendNicknameAlert userId={userId} nickname={nickname} name={name} />,
    )
}

function FriendNicknameAlert({
    userId,
    nickname,
    name,
}: {
    userId: string
    nickname: string | undefined
    name: string
}) {
    const session = useSession()
    const [text, setText] = useState(nickname ?? '')
    // handleSubmit: saves, then toasts the new nickname. A rejection keeps the alert open.
    const save = async () => {
        await setFriendNickname(session, userId, text)
        showToast({
            content: text
                ? t('userProfile.friendNicknameChanged', { nickname: text })
                : t('userProfile.friendNicknameCleared'),
        })
    }
    return (
        <AlertModal
            title={
                nickname === undefined
                    ? t('userProfile.addFriendNickname')
                    : t('userProfile.changeFriendNickname')
            }
            content={t('userProfile.friendNicknameDescription')}
            extraContent={
                <TextField
                    value={text}
                    onChangeText={setText}
                    accessibilityLabel={t('userProfile.friendNickname')}
                    placeholder={name}
                    maxLength={MAX_FRIEND_NICKNAME_LENGTH}
                    autoFocus
                    clearable
                />
            }
            actions={
                <AlertActions>
                    <AlertActionButton
                        text={t('userProfile.save')}
                        onPress={save}
                    />
                    <AlertActionButton
                        variant="secondary"
                        text={t('common.cancel')}
                    />
                </AlertActions>
            }
        />
    )
}
