import { useState } from 'react'
import { MAX_GUILD_NAME_LENGTH } from '../../../core/discord/guild'
import { MAX_GUILD_DESCRIPTION_LENGTH } from '../../../core/discord/guildSettings'
import { Permission } from '../../../core/discord/permissions'
import { GuildIcon } from '../../../design/components/avatars/GuildIcon'
import { TextAreaField } from '../../../design/components/inputs/TextAreaField'
import { TextInput } from '../../../design/components/inputs/TextInput'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { ICON_PICKER_SIZE, IconPicker } from '../shared/IconPicker'
import { SaveScaffold } from '../shared/SaveScaffold'
import { useSaveGuild } from '../shared/useSaveGuild'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { showUnavailable } from '../unavailable'
import { PrivateProfileRow } from './PrivateProfileRow'
import type { GuildEdit } from '../../../stores/guildActions'
import type { Guild } from '../../../stores/guilds'
import type { IconChange } from '../shared/IconPicker'

/** The server icon's rounded corners. */
const ICON_RADIUS = 24

function changesOf(
    guild: Guild,
    name: string,
    description: string,
    icon: IconChange,
): GuildEdit {
    const edit: GuildEdit = {}
    if (name !== guild.name) edit.name = name
    if (description !== (guild.description ?? ''))
        edit.description = description || null
    if (icon !== undefined) edit.icon = icon === 'cleared' ? null : icon.dataUri
    return edit
}

function ProfileForm({ guild }: { guild: Guild }) {
    const [name, setName] = useState(guild.name)
    const [description, setDescription] = useState(guild.description ?? '')
    const [icon, setIcon] = useState<IconChange>()
    const save = useSaveGuild(
        guild.id,
        changesOf(guild, name.trim(), description, icon),
    )
    return (
        <SaveScaffold title={t('serverSettings.profile')} save={save}>
            <IconPicker
                change={icon}
                held={!!guild.icon}
                radius={ICON_RADIUS}
                labels={{
                    upload: t('serverSettings.overview.uploadIcon'),
                    remove: t('serverSettings.overview.removeIcon'),
                }}
                renderIcon={cleared => (
                    <GuildIcon
                        guild={cleared ? { ...guild, icon: null } : guild}
                        size={ICON_PICKER_SIZE}
                        radius={ICON_RADIUS}
                    />
                )}
                onChange={setIcon}
            />
            <TextInput
                label={t('serverSettings.overview.name')}
                value={name}
                maxLength={MAX_GUILD_NAME_LENGTH}
                editable={!save.submitting}
                errorMessage={save.errors.name}
                onChangeText={setName}
            />
            <TextAreaField
                label={t('serverSettings.overview.description')}
                description={t('serverSettings.overview.descriptionHint')}
                placeholder={t(
                    'serverSettings.overview.descriptionPlaceholder',
                )}
                value={description}
                maxLength={MAX_GUILD_DESCRIPTION_LENGTH}
                editable={!save.submitting}
                errorMessage={save.errors.description}
                onChangeText={setDescription}
            />
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.overview.traits')}
                    arrow
                    onPress={showUnavailable}
                />
                <TableRow
                    label={t('serverSettings.overview.games')}
                    arrow
                    onPress={showUnavailable}
                />
            </TableRowGroup>
            <PrivateProfileRow guildId={guild.id} />
        </SaveScaffold>
    )
}

/** GuildSettingsModalOverview's profile fields: icon, name, description and Private Profile. Traits and Games aren't built. Needs Manage Server. */
export function ProfileScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <ProfileForm guild={guild} />
}
