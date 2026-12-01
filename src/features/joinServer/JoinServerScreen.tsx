import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { parseInviteInput } from '../../core/discord/inviteUrl'
import { Button } from '../../design/components/buttons/Button'
import { TextInput } from '../../design/components/inputs/TextInput'
import { PageScaffold } from '../../design/components/layout/PageScaffold'
import { t } from '../../i18n'

/** JoinServer's first example. */
const PLACEHOLDER = 'https://discord.gg/hTKzmak'

/** accept_invite/JoinServer, with the way to a server of one's own in place of the Student Hubs. */
export function JoinServerScreen() {
    const navigation = useNavigation()
    const [text, setText] = useState('')
    const [invalid, setInvalid] = useState(false)
    const empty = text.trim() === ''
    const join = () => {
        if (empty) return
        const invite = parseInviteInput(text)
        setInvalid(!invite)
        if (invite) navigation.navigate('invite', invite)
    }
    return (
        <PageScaffold
            title={t('joinServer.title')}
            description={t('joinServer.description')}
            footer={
                <>
                    <Button
                        size="lg"
                        grow
                        variant="secondary"
                        text={t('createServer.create')}
                        onPress={() => navigation.navigate('createServer')}
                    />
                    <Button
                        size="lg"
                        grow
                        text={t('joinServer.join')}
                        disabled={empty}
                        onPress={join}
                    />
                </>
            }
        >
            <TextInput
                label={t('joinServer.inviteLink')}
                placeholder={PLACEHOLDER}
                value={text}
                errorMessage={invalid ? t('joinServer.invalid') : undefined}
                autoFocus
                autoCapitalize="none"
                autoCorrect={false}
                clearable
                returnKeyType="join"
                onSubmitEditing={join}
                onChangeText={next => {
                    setText(next)
                    setInvalid(false)
                }}
            />
        </PageScaffold>
    )
}
