import { useRoute } from '@react-navigation/native'
import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import {
    FOLLOW_DESTINATION_CHANNEL_TYPES,
    WEBHOOK_CHANNEL_TYPES,
} from '../../core/discord/channelType'
import { Permission } from '../../core/discord/permissions'
import { WebhookType, webhookUrl } from '../../core/discord/webhooks'
import { useSession, useSessionStore } from '../../core/react'
import { Avatar } from '../../design/components/avatars/Avatar'
import { TextInput } from '../../design/components/inputs/TextInput'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../design/components/layout/SettingsScaffold'
import { Text } from '../../design/components/Text'
import { TableRow, TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { channelsStore } from '../../stores/channels/channels'
import { can } from '../../stores/permissions'
import { ChannelSelectRow } from '../serverSettings/shared/ChannelSelectRow'
import {
    ICON_PICKER_SIZE,
    IconPicker,
} from '../serverSettings/shared/IconPicker'
import { channelIcon } from '../servers/channelIcon'
import { confirmDeleteWebhook, useSaveWebhook } from './editWebhook'
import { useWebhookAccess } from './useWebhookAccess'
import type { Webhook, WebhookEdit } from '../../stores/webhooks'
import type { IconChange } from '../serverSettings/shared/IconPicker'
import type { EditWebhookParams } from './routes'

/** A round avatar. */
const AVATAR_RADIUS = ICON_PICKER_SIZE / 2

/** IconLabelBlock's uploader as the server icon's picker. */
function AvatarPicker({
    webhook,
    change,
    onChange,
}: {
    webhook: Webhook
    change: IconChange
    onChange: (icon: IconChange) => void
}) {
    return (
        <IconPicker
            change={change}
            held={webhook.avatar !== null}
            radius={AVATAR_RADIUS}
            labels={{
                upload: t('integrations.changeAvatar'),
                remove: t('profileEditor.removeAvatar'),
            }}
            renderIcon={cleared => (
                <Avatar
                    user={{
                        id: webhook.id,
                        avatar: cleared ? null : webhook.avatar,
                    }}
                    size={ICON_PICKER_SIZE}
                />
            )}
            onChange={onChange}
        />
    )
}

/** The Webhook URL group: the URL, copied on a press. */
function UrlRow({ webhookId, token }: { webhookId: string; token: string }) {
    const [copied, setCopied] = useState(false)
    const url = webhookUrl(webhookId, token)
    return (
        <TableRowGroup title={t('integrations.webhookUrl')} hasIcons>
            <TableRow
                icon={<TableRowIcon name="LinkIcon" />}
                label={url}
                labelLineClamp={1}
                trailing={
                    <Text variant="text-sm/medium" color="TEXT_LINK">
                        {t(
                            copied
                                ? 'integrations.copied'
                                : 'integrations.copy',
                        )}
                    </Text>
                }
                onPress={() =>
                    Clipboard.setStringAsync(url)
                        .then(() => setCopied(true))
                        .catch(() => {})
                }
            />
        </TableRowGroup>
    )
}

/** EditWebhook's form. A followed channel has no avatar or URL to edit, and only moves to a text channel. */
function EditWebhookForm({
    guildId,
    webhook,
}: {
    guildId: string
    webhook: Webhook
}) {
    const session = useSession()
    const [name, setName] = useState(webhook.name ?? '')
    const [channelId, setChannelId] = useState(webhook.channel_id)
    const [avatar, setAvatar] = useState<IconChange>()
    const channelType = useSessionStore(channelsStore, state =>
        channelId ? state.channels[channelId]?.type : undefined,
    )
    const follower = webhook.type === WebhookType.CHANNEL_FOLLOWER
    const edit: WebhookEdit = {}
    if (name !== (webhook.name ?? '')) edit.name = name
    if (channelId && channelId !== webhook.channel_id)
        edit.channel_id = channelId
    if (avatar !== undefined)
        edit.avatar = avatar === 'cleared' ? null : avatar.dataUri
    const { save, submitting, nameError, hasChanges, close } = useSaveWebhook(
        webhook,
        edit,
    )
    return (
        <SettingsScaffold
            title={t('integrations.editWebhook')}
            trailing={
                <HeaderSubmit
                    label={t('settings.save')}
                    enabled={hasChanges}
                    submitting={submitting}
                    onPress={save}
                />
            }
        >
            {!follower && (
                <AvatarPicker
                    webhook={webhook}
                    change={avatar}
                    onChange={setAvatar}
                />
            )}
            <TextInput
                label={t('integrations.name')}
                value={name}
                errorMessage={nameError}
                onChangeText={setName}
            />
            <TableRowGroup hasIcons>
                <ChannelSelectRow
                    guildId={guildId}
                    label={t('integrations.channel')}
                    icon={
                        channelType !== undefined && (
                            <TableRowIcon name={channelIcon(channelType)} />
                        )
                    }
                    types={
                        follower
                            ? FOLLOW_DESTINATION_CHANNEL_TYPES
                            : WEBHOOK_CHANNEL_TYPES
                    }
                    filter={channel =>
                        can(session, channel.id, Permission.MANAGE_WEBHOOKS)
                    }
                    value={channelId}
                    onChange={next => next && setChannelId(next)}
                />
            </TableRowGroup>
            {webhook.token && (
                <UrlRow webhookId={webhook.id} token={webhook.token} />
            )}
            <TableRowGroup hasIcons>
                <TableRow
                    variant="danger"
                    icon={<TableRowIcon name="TrashIcon" variant="danger" />}
                    label={t('integrations.delete')}
                    onPress={() =>
                        confirmDeleteWebhook(session, webhook, close)
                    }
                />
            </TableRowGroup>
        </SettingsScaffold>
    )
}

/** IntegrationsSettingsEditWebhook. */
export function EditWebhookScreen() {
    const params = useRoute().params as EditWebhookParams
    const allowed = useWebhookAccess(params)
    return (
        allowed && (
            <EditWebhookForm
                guildId={params.guildId}
                webhook={params.webhook}
            />
        )
    )
}
