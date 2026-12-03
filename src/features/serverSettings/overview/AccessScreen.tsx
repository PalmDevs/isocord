import { useNavigation } from '@react-navigation/native'
import { useState } from 'react'
import { GuildFeature, GuildNsfwLevel } from '../../../core/discord/guild'
import { Permission } from '../../../core/discord/permissions'
import {
    TableRadioGroup,
    TableRadioRow,
    TableSwitchRow,
} from '../../../design/components/table/TableControlRows'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { SaveScaffold } from '../shared/SaveScaffold'
import { useSaveGuild } from '../shared/useSaveGuild'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { RULES_ROUTE } from './routes'
import type { GuildEdit } from '../../../stores/guildActions'
import type { Guild } from '../../../stores/guilds'
import type { ServerSettingsRouteParams } from '../routes'

/** How people join. Ours: the reference's mobile settings have no such page, it is the web's Access. */
const JoinMode = {
    INVITE_ONLY: 'invite',
    DISCOVERABLE: 'discoverable',
} as const
type JoinModeValue = (typeof JoinMode)[keyof typeof JoinMode]

interface Form {
    mode: JoinModeValue
    ageRestricted: boolean
}

const formOf = (guild: Guild): Form => ({
    mode: guild.features?.includes(GuildFeature.DISCOVERABLE)
        ? JoinMode.DISCOVERABLE
        : JoinMode.INVITE_ONLY,
    // The reference reads ownerConfiguredContentLevel, which the store doesn't keep.
    ageRestricted: guild.nsfwLevel === GuildNsfwLevel.AGE_RESTRICTED,
})

function changesOf(guild: Guild, form: Form): GuildEdit {
    const held = formOf(guild)
    const edit: GuildEdit = {}
    if (form.mode !== held.mode) {
        const others = (guild.features ?? []).filter(
            feature => feature !== GuildFeature.DISCOVERABLE,
        )
        edit.features =
            form.mode === JoinMode.DISCOVERABLE
                ? [...others, GuildFeature.DISCOVERABLE]
                : others
    }
    if (form.ageRestricted !== held.ageRestricted)
        edit.owner_configured_content_level = form.ageRestricted
            ? GuildNsfwLevel.AGE_RESTRICTED
            : GuildNsfwLevel.DEFAULT
    return edit
}

/**
 * How people join. Invite Only and Discoverable are the DISCOVERABLE feature. Apply to Join needs the member
 * verification form and manual approval, which the app doesn't have.
 */
function JoinGroup({
    community,
    mode,
    onChange,
}: {
    community: boolean
    mode: JoinModeValue
    onChange: (mode: JoinModeValue) => void
}) {
    return (
        <TableRadioGroup
            title={t('serverSettings.access')}
            value={mode}
            onChange={next => onChange(next as JoinModeValue)}
        >
            <TableRadioRow
                value={JoinMode.INVITE_ONLY}
                label={t('serverSettings.overview.inviteOnly')}
                subLabel={t('serverSettings.overview.inviteOnlyHint')}
            />
            <TableRadioRow
                value="apply"
                label={t('serverSettings.overview.applyToJoin')}
                subLabel={`${t('serverSettings.overview.applyToJoinHint')} ${t('serverSettings.unavailable')}`}
                disabled
            />
            <TableRadioRow
                value={JoinMode.DISCOVERABLE}
                label={t('serverSettings.overview.discoverable')}
                subLabel={
                    community
                        ? t('serverSettings.overview.discoverableHint')
                        : `${t('serverSettings.overview.discoverableHint')} ${t('serverSettings.overview.needsCommunity')}`
                }
                disabled={!community}
            />
        </TableRadioGroup>
    )
}

/** GuildSettingsOwnerConfiguredContentLevel. */
function AgeRestrictedGroup({
    value,
    onChange,
}: {
    value: boolean
    onChange: (value: boolean) => void
}) {
    return (
        <TableRowGroup>
            <TableSwitchRow
                label={t('serverSettings.overview.ageRestricted')}
                subLabel={t('serverSettings.overview.ageRestrictedHint')}
                value={value}
                onValueChange={onChange}
            />
        </TableRowGroup>
    )
}

function AccessForm({ guild }: { guild: Guild }) {
    const navigation = useNavigation()
    const [form, setForm] = useState(formOf(guild))
    const save = useSaveGuild(guild.id, changesOf(guild, form))
    const community = guild.features?.includes(GuildFeature.COMMUNITY) ?? false
    return (
        <SaveScaffold title={t('serverSettings.access')} save={save}>
            <JoinGroup
                community={community}
                mode={form.mode}
                onChange={mode => setForm({ ...form, mode })}
            />
            <TableRowGroup>
                <TableRow
                    label={t('serverSettings.overview.rules')}
                    arrow
                    onPress={() =>
                        navigation.navigate(RULES_ROUTE, {
                            guildId: guild.id,
                        } satisfies ServerSettingsRouteParams)
                    }
                />
            </TableRowGroup>
            <AgeRestrictedGroup
                value={form.ageRestricted}
                onChange={ageRestricted => setForm({ ...form, ageRestricted })}
            />
        </SaveScaffold>
    )
}

/** Access: how people join, the rules and the age restriction. Needs Manage Server. */
export function AccessScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <AccessForm guild={guild} />
}
