import { useState } from 'react'
import { Keyboard } from 'react-native'
import { ApiError } from '../../core/api/rest'
import { MAX_REQUEST_NOTE_LENGTH } from '../../core/discord/relationships'
import { logger } from '../../core/log'
import { useSession } from '../../core/react'
import { Button } from '../../design/components/buttons/Button'
import { TextAreaField } from '../../design/components/inputs/TextAreaField'
import { TextInput } from '../../design/components/inputs/TextInput'
import { PageScaffold } from '../../design/components/layout/PageScaffold'
import { t } from '../../i18n'
import { sendFriendRequestByTag } from '../../stores/relationships'
import { showToast } from '../toasts'
import { friendRequestError } from './requestActions'

const log = logger('Friends')

/** AddFriendById's maxLength. */
const MAX_TAG_LENGTH = 37
/** FriendsUtils.validateDiscordTag: a username, or one with a discriminator. */
const VALID_USERNAME = /^[a-zA-Z0-9_\\.]+$/
const isValidTag = (tag: string) =>
    VALID_USERNAME.test(tag) || tag.includes('#')

/** Returns whether the server rejected the personalized message: the form error's `note` field. */
const isNoteError = (error: unknown): boolean =>
    error instanceof ApiError &&
    (error.body?.errors?.note ?? error.body?.note) != null

/** UsernameSearchScreen (AddFriendById): sends a friend request to a username. */
export function AddByUsernameScreen() {
    const session = useSession()
    const [text, setText] = useState('')
    const [note, setNote] = useState('')
    const [error, setError] = useState<string>()
    const [noteError, setNoteError] = useState<string>()
    const [sending, setSending] = useState(false)
    const tag = text.trim().replace(/^@/, '')

    const send = async () => {
        if (sending) return
        if (!tag) {
            setError(t('friends.usernameRequired'))
            return
        }
        if (!isValidTag(tag)) {
            setError(t('friends.error.invalid'))
            return
        }
        setError(undefined)
        setNoteError(undefined)
        setSending(true)
        try {
            await sendFriendRequestByTag(session, tag, note.trim() || undefined)
            setText('')
            setNote('')
            Keyboard.dismiss()
            // presentAddedFriendToast.
            showToast({
                key: 'TOAST_ADD_FRIEND',
                content: t('friends.requestSent'),
                icon: 'FriendsIcon',
                iconColor: 'STATUS_POSITIVE',
            })
        } catch (failure) {
            log.warn('Sending a friend request failed', failure)
            if (isNoteError(failure)) setNoteError(t('friends.error.note'))
            else
                setError(
                    failure instanceof ApiError
                        ? friendRequestError(failure, tag)
                        : t('error.generic'),
                )
        }
        setSending(false)
    }

    return (
        <PageScaffold
            title={t('friends.addTitle')}
            description={t('friends.addDescription')}
            footer={
                <Button
                    size="lg"
                    grow
                    text={t('friends.sendRequest')}
                    loading={sending}
                    disabled={tag === ''}
                    onPress={() => void send()}
                />
            }
        >
            <TextInput
                label={t('friends.addViaUsername')}
                placeholder={t('friends.enterUsername')}
                value={text}
                errorMessage={error}
                autoFocus
                autoCapitalize="none"
                autoCorrect={false}
                clearable
                maxLength={MAX_TAG_LENGTH}
                returnKeyType="send"
                onSubmitEditing={() => void send()}
                onChangeText={next => {
                    setText(next)
                    setError(undefined)
                }}
            />
            <TextAreaField
                label={t('friends.noteLabel')}
                description={t('friends.noteDescription')}
                value={note}
                errorMessage={noteError}
                maxLength={MAX_REQUEST_NOTE_LENGTH}
                returnKeyType="done"
                submitBehavior="submit"
                onSubmitEditing={() => void send()}
                onChangeText={next => {
                    setNote(next.replace(/\n/g, ''))
                    setNoteError(undefined)
                }}
            />
        </PageScaffold>
    )
}
