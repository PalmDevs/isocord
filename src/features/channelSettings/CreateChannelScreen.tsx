import { useNavigation, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import { MAX_CHANNEL_NAME_LENGTH } from '../../core/discord/channelLimits'
import { ChannelType } from '../../core/discord/channelType'
import { GuildFeature } from '../../core/discord/guild'
import { TextInput } from '../../design/components/inputs/TextInput'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../design/components/layout/SettingsScaffold'
import {
    TableRadioGroup,
    TableRadioRow,
    TableSwitchRow,
} from '../../design/components/table/TableControlRows'
import { TableRowIcon } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { channelIcon, lockedChannelIcon } from '../servers/channelIcon'
import { openCreateChannelMembers } from './routes'
import { sanitizeChannelName } from './sanitizeChannelName'
import { useCreateChannel, useManageableGuild } from './useCreateChannel'
import type { MessageKey } from '../../i18n'
import type { Guild } from '../../stores/guilds'
import type { CreateChannelRouteParams } from './routes'

interface ChannelTypeOption {
    type: number
    labelKey: MessageKey
    descriptionKey: MessageKey
}

const BASE_TYPES: ChannelTypeOption[] = [
    {
        type: ChannelType.GUILD_TEXT,
        labelKey: 'createChannel.type.text',
        descriptionKey: 'createChannel.type.textDescription',
    },
    {
        type: ChannelType.GUILD_VOICE,
        labelKey: 'createChannel.type.voice',
        descriptionKey: 'createChannel.type.voiceDescription',
    },
]

const ANNOUNCEMENT_OPTION: ChannelTypeOption = {
    type: ChannelType.GUILD_ANNOUNCEMENT,
    labelKey: 'createChannel.type.announcement',
    descriptionKey: 'createChannel.type.announcementDescription',
}

const COMMUNITY_TYPES: ChannelTypeOption[] = [
    {
        type: ChannelType.GUILD_FORUM,
        labelKey: 'createChannel.type.forum',
        descriptionKey: 'createChannel.type.forumDescription',
    },
    {
        type: ChannelType.GUILD_MEDIA,
        labelKey: 'createChannel.type.media',
        descriptionKey: 'createChannel.type.mediaDescription',
    },
]

function availableTypes(guild: Guild): ChannelTypeOption[] {
    const list = [...BASE_TYPES]
    if (guild.features?.includes(GuildFeature.NEWS))
        list.splice(1, 0, ANNOUNCEMENT_OPTION)
    if (guild.features?.includes(GuildFeature.COMMUNITY))
        list.push(...COMMUNITY_TYPES)
    return list
}

/** EasyChannelPermissionSettings: private toggle helper text by channel type. */
function privateDescriptionKey(type: number): MessageKey {
    if (type === ChannelType.GUILD_CATEGORY)
        return 'createChannel.privateCategoryDescription'
    if (type === ChannelType.GUILD_VOICE)
        return 'createChannel.privateVoiceDescription'
    return 'createChannel.privateChannelDescription'
}

function CreateChannelForm({
    guild,
    initialType,
    parentId,
}: {
    guild: Guild
    initialType?: number
    parentId?: string
}) {
    const navigation = useNavigation()
    const isCategory = initialType === ChannelType.GUILD_CATEGORY
    const [type, setType] = useState(initialType ?? ChannelType.GUILD_TEXT)
    const [name, setName] = useState('')
    const [isPrivateChannel, setIsPrivateChannel] = useState(false)
    const [error, setError] = useState<string>()
    const { submitting, create } = useCreateChannel(guild.id)

    const types = availableTypes(guild)
    // CreateChannel's header button: a private channel picks who gets in first (ADD_MEMBERS).
    const submit = async () => {
        const trimmed = name.trim()
        if (!trimmed) return
        const draft = { guildId: guild.id, type, name: trimmed, parentId }
        if (isPrivateChannel) return openCreateChannelMembers(navigation, draft)
        await create(draft, [], 1, errors => {
            setError(errors.name)
            return errors.name !== undefined
        })
    }

    return (
        <SettingsScaffold
            title={t(
                isCategory
                    ? 'createChannel.createCategory'
                    : 'channelActions.createChannel',
            )}
            trailing={
                <HeaderSubmit
                    label={t(
                        isPrivateChannel
                            ? 'createChannel.next'
                            : 'channelActions.duplicateCreate',
                    )}
                    enabled={name.trim() !== ''}
                    submitting={submitting}
                    onPress={submit}
                />
            }
        >
            <TextInput
                label={t(
                    isCategory
                        ? 'channelSettings.categoryName'
                        : 'channelSettings.channelName',
                )}
                autoFocus
                value={name}
                maxLength={MAX_CHANNEL_NAME_LENGTH}
                errorMessage={error}
                onChangeText={text => {
                    setError(undefined)
                    setName(sanitizeChannelName(text, type))
                }}
            />
            {!isCategory && (
                <TableRadioGroup
                    title={t('createChannel.channelType')}
                    hasIcons
                    value={String(type)}
                    onChange={value => {
                        const next = Number(value)
                        setType(next)
                        setName(current => sanitizeChannelName(current, next))
                    }}
                >
                    {types.map(option => (
                        <TableRadioRow
                            key={option.type}
                            value={String(option.type)}
                            icon={
                                <TableRowIcon
                                    name={
                                        // CreateChannelModal: the lock icons while private.
                                        isPrivateChannel
                                            ? lockedChannelIcon(option.type)
                                            : channelIcon(option.type)
                                    }
                                />
                            }
                            label={t(option.labelKey)}
                            subLabel={t(option.descriptionKey)}
                        />
                    ))}
                </TableRadioGroup>
            )}
            <TableRowGroup hasIcons helperText={t(privateDescriptionKey(type))}>
                <TableSwitchRow
                    icon={<TableRowIcon name="LockIcon" />}
                    label={t(
                        isCategory
                            ? 'createChannel.privateCategory'
                            : 'createChannel.privateChannel',
                    )}
                    value={isPrivateChannel}
                    onValueChange={setIsPrivateChannel}
                />
            </TableRowGroup>
        </SettingsScaffold>
    )
}

/**
 * CreateChannelModal: creates a channel or category in a server. Needs MANAGE_CHANNELS.
 */
export function CreateChannelScreen() {
    const { guildId, initialType, parentId } = useRoute()
        .params as CreateChannelRouteParams
    const guild = useManageableGuild(guildId)
    if (!guild) return null
    return (
        <CreateChannelForm
            guild={guild}
            initialType={initialType}
            parentId={parentId}
        />
    )
}
