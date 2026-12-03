import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { ApiError } from '../../core/api/rest'
import { MfaCancelledError, mfaStore } from '../../core/mfa'
import { Button } from '../../design/components/buttons/Button'
import { TextInput } from '../../design/components/inputs/TextInput'
import {
    AlertActionButton,
    AlertActions,
    AlertModal,
} from '../../design/components/modals/AlertModal'
import {
    dismissAlert,
    openAlert,
} from '../../design/components/modals/alertStore'
import { t } from '../../i18n'
import type { FinishMfa } from '../../core/mfa'

const ALERT_KEY = 'mfa'
/** MFA.TOTP_CODE_LENGTH; a longer code is a backup code (BACKUP_CODE_MIN_LENGTH 8). */
const TOTP_CODE_LENGTH = 6
const BACKUP_CODE_MAX_LENGTH = 11

/** Opens the code alert whenever a request waits on two-factor auth. Closing it cancels the request. */
export function MfaPrompt() {
    const pending = useStore(mfaStore, state => state.pending)
    useEffect(() => {
        if (!pending) return
        openAlert(
            ALERT_KEY,
            <MfaAlert finish={pending.finish} onToken={pending.resolve} />,
            () => pending.reject(new MfaCancelledError()),
        )
    }, [pending])
    return null
}

/**
 * MFAModal for an authenticator or backup code. Ours: one field for both, told apart by length, as the login's
 * placeholder suggests. SMS and security keys aren't offered.
 */
function MfaAlert({
    finish,
    onToken,
}: {
    finish: FinishMfa
    onToken: (token: string) => void
}) {
    const [code, setCode] = useState('')
    const [error, setError] = useState<string>()
    const [verifying, setVerifying] = useState(false)
    const verify = async () => {
        setVerifying(true)
        setError(undefined)
        try {
            const trimmed = code.replace(/\s/g, '')
            onToken(
                await finish(
                    trimmed.length > TOTP_CODE_LENGTH ? 'backup' : 'totp',
                    trimmed,
                ),
            )
            dismissAlert(ALERT_KEY)
        } catch (failure) {
            setError(
                failure instanceof ApiError
                    ? failure.message
                    : t('error.generic'),
            )
        } finally {
            setVerifying(false)
        }
    }
    return (
        <AlertModal
            title={t('auth.mfa.title')}
            content={t('auth.mfa.totpPrompt')}
            extraContent={
                <TextInput
                    label={t('auth.mfa.codeLabel')}
                    placeholder={t('auth.mfa.codePlaceholder')}
                    value={code}
                    onChangeText={setCode}
                    errorMessage={error}
                    maxLength={BACKUP_CODE_MAX_LENGTH}
                    autoFocus
                    autoCapitalize="none"
                    autoCorrect={false}
                    onSubmitEditing={verify}
                />
            }
            actions={
                <AlertActions>
                    <Button
                        text={t('auth.mfa.verify')}
                        grow
                        loading={verifying}
                        disabled={code.trim().length < TOTP_CODE_LENGTH}
                        onPress={verify}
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
