import * as Clipboard from 'expo-clipboard'
import { useEffect, useState } from 'react'
import { fieldErrors } from '../../../core/api/auth'
import {
    guildTemplateUrl,
    MAX_TEMPLATE_DESCRIPTION_LENGTH,
    MAX_TEMPLATE_NAME_LENGTH,
} from '../../../core/discord/guildCommunity'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { Button } from '../../../design/components/buttons/Button'
import { TextAreaField } from '../../../design/components/inputs/TextAreaField'
import { TextInput } from '../../../design/components/inputs/TextInput'
import { SettingsScaffold } from '../../../design/components/layout/SettingsScaffold'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { Text } from '../../../design/components/Text'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import {
    createGuildTemplate,
    deleteGuildTemplate,
    fetchGuildTemplate,
    syncGuildTemplate,
    updateGuildTemplate,
} from '../../../stores/guildTemplates'
import { showToast } from '../../toasts'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import type { GuildTemplate } from '../../../stores/guildTemplates'

const log = logger('ServerSettings')

/** Runs a template request, with the failure in a toast. Returns whether it worked. */
async function attempt(request: () => Promise<unknown>): Promise<boolean> {
    try {
        await request()
        return true
    } catch (error) {
        log.warn('Server template request failed', error)
        showToast({
            key: 'server-settings-error',
            variant: 'critical',
            content:
                Object.values(fieldErrors(error))[0] ??
                t('serverSettings.saveError'),
        })
        return false
    }
}

function TemplateForm({
    guildId,
    template,
    onChange,
}: {
    guildId: string
    template: GuildTemplate | null
    onChange: (template: GuildTemplate | null) => void
}) {
    const session = useSession()
    const [name, setName] = useState(template?.name ?? '')
    const [description, setDescription] = useState(template?.description ?? '')
    const [busy, setBusy] = useState(false)
    const edit = { name, description: description || null }
    const changed =
        name !== (template?.name ?? '') ||
        description !== (template?.description ?? '')
    // Runs `request` and holds its template, or none for a delete. A delete needs no toast: the form empties.
    const run = async (request: () => Promise<GuildTemplate | undefined>) => {
        setBusy(true)
        let result: GuildTemplate | undefined
        const worked = await attempt(async () => {
            result = await request()
            onChange(result ?? null)
        })
        setBusy(false)
        if (worked && result) showToast({ content: t('serverSettings.saved') })
    }
    return (
        <>
            <TextInput
                label={t('serverSettings.community.templateTitle')}
                value={name}
                maxLength={MAX_TEMPLATE_NAME_LENGTH}
                onChangeText={setName}
            />
            <TextAreaField
                label={t('serverSettings.community.templateDescription')}
                value={description}
                maxLength={MAX_TEMPLATE_DESCRIPTION_LENGTH}
                onChangeText={setDescription}
            />
            {template ? (
                <TemplateActions
                    template={template}
                    busy={busy}
                    onSave={() =>
                        run(() =>
                            updateGuildTemplate(
                                session,
                                guildId,
                                template.code,
                                edit,
                            ),
                        )
                    }
                    onSync={() =>
                        run(() =>
                            syncGuildTemplate(session, guildId, template.code),
                        )
                    }
                    onDelete={() =>
                        showConfirmModal({
                            key: 'delete-template',
                            title: t('serverSettings.community.templateDelete'),
                            content: t(
                                'serverSettings.community.templateDeleteBody',
                            ),
                            confirmText: t(
                                'serverSettings.community.templateDelete',
                            ),
                            onConfirm: () =>
                                run(async () => {
                                    await deleteGuildTemplate(
                                        session,
                                        guildId,
                                        template.code,
                                    )
                                    return undefined
                                }),
                        })
                    }
                    saveDisabled={!changed || !name.trim()}
                />
            ) : (
                <Button
                    text={t('serverSettings.community.templateGenerate')}
                    disabled={!name.trim()}
                    loading={busy}
                    onPress={() =>
                        run(() => createGuildTemplate(session, guildId, edit))
                    }
                />
            )}
        </>
    )
}

/** The rows of an existing template: its link, Save, Sync and Delete. */
function TemplateActions({
    template,
    busy,
    saveDisabled,
    onSave,
    onSync,
    onDelete,
}: {
    template: GuildTemplate
    busy: boolean
    saveDisabled: boolean
    onSave: () => void
    onSync: () => void
    onDelete: () => void
}) {
    const url = guildTemplateUrl(template.code)
    return (
        <>
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.community.templateLink')}
                    subLabel={url}
                    onPress={() => {
                        Clipboard.setStringAsync(url).catch(() => {})
                        showToast({
                            content: t('serverSettings.community.linkCopied'),
                        })
                    }}
                />
                <TableRow
                    label={t('serverSettings.community.templateSync')}
                    disabled={busy}
                    onPress={onSync}
                />
                <TableRow
                    label={t('serverSettings.community.templateDelete')}
                    variant="danger"
                    disabled={busy}
                    onPress={onDelete}
                />
            </TableRowGroup>
            <Button
                text={t('settings.save')}
                disabled={saveDisabled}
                loading={busy}
                onPress={onSave}
            />
        </>
    )
}

function Template({ guildId }: { guildId: string }) {
    const session = useSession()
    // undefined while loading, null for a server without a template.
    const [template, setTemplate] = useState<GuildTemplate | null>()
    useEffect(() => {
        fetchGuildTemplate(session, guildId)
            .then(found => setTemplate(found ?? null))
            .catch(error => {
                log.warn('Could not load the server template', error)
                showToast({
                    key: 'server-settings-error',
                    variant: 'critical',
                    content: t('serverSettings.saveError'),
                })
            })
    }, [session, guildId])
    return (
        <SettingsScaffold title={t('serverSettings.template')}>
            {/* GuildSettingsModalTemplate's intro, above the form. */}
            <Text variant="text-sm/medium" color="TEXT_SUBTLE">
                {t('serverSettings.community.templateIntro')}
            </Text>
            {template === undefined ? (
                <ActivityIndicator />
            ) : (
                <TemplateForm
                    // Remounts when the template appears or goes, so the fields start from it.
                    key={template?.code ?? ''}
                    guildId={guildId}
                    template={template}
                    onChange={setTemplate}
                />
            )}
        </SettingsScaffold>
    )
}

/** GuildSettingsModalTemplate: creates, edits, syncs and deletes the server's template. */
export function TemplateScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <Template guildId={guild.id} />
}
