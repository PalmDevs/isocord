import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { ChannelType } from '../../../core/discord/channelType'
import { GuildFeature } from '../../../core/discord/guild'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { updateGuild } from '../../../stores/guildActions'
import { showToast } from '../../toasts'
import { ChannelSelectRow } from '../shared/ChannelSelectRow'
import { useSaveGuild } from '../shared/useSaveGuild'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { LanguageSelectRow } from './LanguageSelectRow'
import type { Session } from '../../../core/session'
import type { GuildEdit } from '../../../stores/guildActions'
import type { Guild } from '../../../stores/guilds'

const log = logger('ServerSettings')

/** The rules and updates channels are text channels, as GuildSettingsModalCommunity's pickers list. */
const TEXT_TYPES: ReadonlySet<number> = new Set([
    ChannelType.GUILD_TEXT,
    ChannelType.GUILD_ANNOUNCEMENT,
])

/** GuildSettingsModalCommunity's disable: removes COMMUNITY from the features after a confirm. */
function confirmDisableCommunity(
    session: Session,
    guild: Guild,
    goBack: () => void,
) {
    showConfirmModal({
        key: 'disable-community',
        title: t('serverSettings.community.disable'),
        content: t('serverSettings.community.disableBody'),
        confirmText: t('serverSettings.community.disable'),
        onConfirm: async () => {
            try {
                await updateGuild(session, guild.id, {
                    features: (guild.features ?? []).filter(
                        feature => feature !== GuildFeature.COMMUNITY,
                    ),
                })
                goBack()
            } catch (error) {
                log.warn('Could not disable Community', error)
                showToast({
                    key: 'server-settings-error',
                    variant: 'critical',
                    content: t('serverSettings.saveError'),
                })
            }
        },
    })
}

/** A channel that changed: its id, null for none, or undefined for unchanged. */
type ChannelChange = string | null | undefined

function Community({ guild }: { guild: Guild }) {
    const session = useSession()
    const navigation = useNavigation()
    const [rules, setRules] = useState<ChannelChange>()
    const [updates, setUpdates] = useState<ChannelChange>()
    const [safety, setSafety] = useState<ChannelChange>()
    const [language, setLanguage] = useState<string>()
    const edit: GuildEdit = {}
    if (language !== undefined) edit.preferred_locale = language
    if (rules !== undefined) edit.rules_channel_id = rules
    if (updates !== undefined) edit.public_updates_channel_id = updates
    if (safety !== undefined) edit.safety_alerts_channel_id = safety
    const { save, submitting, hasChanges } = useSaveGuild(guild.id, edit)
    return (
        <SettingsScaffold
            title={t('serverSettings.communityOverview')}
            trailing={
                <HeaderSubmit
                    label={t('settings.save')}
                    enabled={hasChanges}
                    submitting={submitting}
                    onPress={save}
                />
            }
        >
            <TableRowGroup>
                <ChannelSelectRow
                    guildId={guild.id}
                    label={t('serverSettings.community.rulesChannel')}
                    subLabel={t('serverSettings.community.rulesChannelHint')}
                    types={TEXT_TYPES}
                    value={
                        rules === undefined
                            ? (guild.rulesChannelId ?? null)
                            : rules
                    }
                    onChange={setRules}
                />
                <ChannelSelectRow
                    guildId={guild.id}
                    label={t('serverSettings.community.updatesChannel')}
                    subLabel={t('serverSettings.community.updatesChannelHint')}
                    types={TEXT_TYPES}
                    value={
                        updates === undefined
                            ? (guild.publicUpdatesChannelId ?? null)
                            : updates
                    }
                    onChange={setUpdates}
                />
                <ChannelSelectRow
                    guildId={guild.id}
                    label={t('serverSettings.community.safetyChannel')}
                    subLabel={t('serverSettings.community.safetyChannelHint')}
                    types={TEXT_TYPES}
                    value={
                        safety === undefined
                            ? (guild.safetyAlertsChannelId ?? null)
                            : safety
                    }
                    onChange={setSafety}
                />
            </TableRowGroup>
            <TableRowGroup>
                <LanguageSelectRow
                    value={language ?? guild.preferredLocale}
                    onChange={setLanguage}
                />
            </TableRowGroup>
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.community.disable')}
                    subLabel={t('serverSettings.community.disableBody')}
                    variant="danger"
                    onPress={() =>
                        confirmDisableCommunity(session, guild, () =>
                            navigation.goBack(),
                        )
                    }
                />
            </TableRowGroup>
        </SettingsScaffold>
    )
}

/** GuildSettingsModalCommunity: the community channels, the primary language and Disable Community. */
export function CommunityScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <Community guild={guild} />
}
