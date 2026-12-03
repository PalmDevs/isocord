import { useEffect, useState } from 'react'
import { fieldErrors } from '../../../core/api/auth'
import { Endpoint } from '../../../core/api/paths'
import {
    BoostLevel,
    MAX_VANITY_CODE_LENGTH,
} from '../../../core/discord/guildCommunity'
import { INVITE_HOST } from '../../../core/discord/inviteUrl'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { TextInput } from '../../../design/components/inputs/TextInput'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { showToast } from '../../toasts'

const log = logger('ServerSettings')

interface VanityUrlResponse {
    code: string | null
}

/**
 * GuildSettingsModalVanityURL: the server's custom invite code. Ours: saved on its own, with the error in a toast.
 */
export function VanityUrl({
    guildId,
    unlocked,
}: {
    guildId: string
    unlocked: boolean
}) {
    const session = useSession()
    const [held, setHeld] = useState<string>()
    const [code, setCode] = useState('')
    const [saving, setSaving] = useState(false)
    useEffect(() => {
        if (!unlocked) return
        session.rest
            .get<VanityUrlResponse>(Endpoint.guildVanityUrl(guildId))
            .then(vanity => {
                setHeld(vanity.code ?? '')
                setCode(vanity.code ?? '')
            })
            .catch(error => log.warn('Could not load the vanity URL', error))
    }, [session, guildId, unlocked])
    if (!unlocked)
        return (
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.community.vanityUrl')}
                    subLabel={t('serverSettings.community.level', {
                        level: BoostLevel.VANITY_URL,
                    })}
                    disabled
                />
            </TableRowGroup>
        )
    const save = async () => {
        setSaving(true)
        try {
            const next = code.trim()
            await session.rest.patch(Endpoint.guildVanityUrl(guildId), {
                body: { code: next || null },
            })
            setHeld(next)
            showToast({ content: t('serverSettings.saved') })
        } catch (error) {
            log.warn('Could not save the vanity URL', error)
            showToast({
                key: 'server-settings-error',
                variant: 'critical',
                content:
                    Object.values(fieldErrors(error))[0] ??
                    t('serverSettings.saveError'),
            })
        } finally {
            setSaving(false)
        }
    }
    return (
        <>
            <TextInput
                label={t('serverSettings.community.vanityUrl')}
                leadingText={`${INVITE_HOST.replace('https://', '')}/`}
                value={code}
                maxLength={MAX_VANITY_CODE_LENGTH}
                editable={held !== undefined}
                autoCapitalize="none"
                onChangeText={setCode}
            />
            <Button
                text={t('settings.save')}
                disabled={held === undefined || code.trim() === held}
                loading={saving}
                onPress={save}
            />
        </>
    )
}
