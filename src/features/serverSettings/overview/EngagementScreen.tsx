import { useState } from 'react'
import { ChannelType } from '../../../core/discord/channelType'
import {
    DefaultMessageNotifications,
    SystemChannelFlags,
} from '../../../core/discord/guild'
import {
    AFK_TIMEOUTS,
    DEFAULT_AFK_TIMEOUT,
} from '../../../core/discord/guildSettings'
import { Permission } from '../../../core/discord/permissions'
import { showSimpleActionSheet } from '../../../design/components/sheets/showSimpleActionSheet'
import {
    TableRadioGroup,
    TableRadioRow,
    TableSwitchRow,
} from '../../../design/components/table/TableControlRows'
import {
    TableRow,
    TableRowTrailingText,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { ChannelSelectRow } from '../shared/ChannelSelectRow'
import { SaveScaffold } from '../shared/SaveScaffold'
import { useSaveGuild } from '../shared/useSaveGuild'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import type { MessageKey } from '../../../i18n'
import type { GuildEdit } from '../../../stores/guildActions'
import type { Guild } from '../../../stores/guilds'

const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60

/** The channels a system message can go to (GuildSettingsModalOverview.handleSystemChannelChange). */
const SYSTEM_CHANNEL_TYPES: ReadonlySet<number> = new Set([
    ChannelType.GUILD_TEXT,
])
/** The channels idle members move to (handleAfkChannelChange). */
const AFK_CHANNEL_TYPES: ReadonlySet<number> = new Set([
    ChannelType.GUILD_VOICE,
])

/** renderSystemMessageSettings' switches. Each is on while its suppress bit is clear. */
const SYSTEM_SWITCHES: { flag: number; label: MessageKey }[] = [
    {
        flag: SystemChannelFlags.SUPPRESS_JOIN_NOTIFICATIONS,
        label: 'serverSettings.overview.systemJoin',
    },
    {
        flag: SystemChannelFlags.SUPPRESS_JOIN_NOTIFICATION_REPLIES,
        label: 'serverSettings.overview.systemJoinReplies',
    },
    {
        flag: SystemChannelFlags.SUPPRESS_PREMIUM_SUBSCRIPTIONS,
        label: 'serverSettings.overview.systemBoost',
    },
    {
        flag: SystemChannelFlags.SUPPRESS_GUILD_REMINDER_NOTIFICATIONS,
        label: 'serverSettings.overview.systemTips',
    },
    {
        flag: SystemChannelFlags.SUPPRESS_ROLE_SUBSCRIPTION_PURCHASE_NOTIFICATIONS,
        label: 'serverSettings.overview.systemRolePurchase',
    },
    {
        flag: SystemChannelFlags.SUPPRESS_ROLE_SUBSCRIPTION_PURCHASE_NOTIFICATION_REPLIES,
        label: 'serverSettings.overview.systemRolePurchaseReplies',
    },
]

interface Form {
    systemChannelId: string | null
    flags: number
    notifications: number
    afkChannelId: string | null
    afkTimeout: number
}

const formOf = (guild: Guild): Form => ({
    systemChannelId: guild.systemChannelId ?? null,
    flags: guild.systemChannelFlags ?? 0,
    notifications:
        guild.defaultMessageNotifications ??
        DefaultMessageNotifications.ALL_MESSAGES,
    afkChannelId: guild.afkChannelId ?? null,
    afkTimeout: guild.afkTimeout ?? DEFAULT_AFK_TIMEOUT,
})

function changesOf(guild: Guild, form: Form): GuildEdit {
    const held = formOf(guild)
    const edit: GuildEdit = {}
    if (form.systemChannelId !== held.systemChannelId)
        edit.system_channel_id = form.systemChannelId
    if (form.flags !== held.flags) edit.system_channel_flags = form.flags
    if (form.notifications !== held.notifications)
        edit.default_message_notifications = form.notifications
    if (form.afkChannelId !== held.afkChannelId)
        edit.afk_channel_id = form.afkChannelId
    if (form.afkTimeout !== held.afkTimeout) edit.afk_timeout = form.afkTimeout
    return edit
}

/** The AFK_TIMEOUTS labels: "5 minutes", "1 hour". */
function timeoutLabel(seconds: number): string {
    const minutes = seconds / SECONDS_PER_MINUTE
    if (minutes < MINUTES_PER_HOUR)
        return t(
            minutes === 1
                ? 'serverSettings.overview.minutes.one'
                : 'serverSettings.overview.minutes.other',
            { count: minutes },
        )
    const hours = minutes / MINUTES_PER_HOUR
    return t(
        hours === 1
            ? 'serverSettings.overview.hours.one'
            : 'serverSettings.overview.hours.other',
        { count: hours },
    )
}

/** handleAFKTimeoutChange. */
function openTimeoutSheet(onChange: (seconds: number) => void) {
    showSimpleActionSheet({
        key: 'server-settings-afk-timeout',
        options: AFK_TIMEOUTS.map(seconds => ({
            label: timeoutLabel(seconds),
            onPress: () => onChange(seconds),
        })),
    })
}

interface SectionProps {
    guildId: string
    form: Form
    onChange: (form: Form) => void
}

/** renderSystemMessageSettings. */
function SystemMessagesGroup({ guildId, form, onChange }: SectionProps) {
    return (
        <TableRowGroup
            title={t('serverSettings.overview.systemMessages')}
            description={t('serverSettings.overview.systemMessagesHint')}
        >
            <ChannelSelectRow
                guildId={guildId}
                label={t('serverSettings.overview.channel')}
                types={SYSTEM_CHANNEL_TYPES}
                value={form.systemChannelId}
                noneLabel={t('serverSettings.overview.noSystemMessages')}
                onChange={systemChannelId =>
                    onChange({ ...form, systemChannelId })
                }
            />
            {SYSTEM_SWITCHES.map(({ flag, label }) => (
                <TableSwitchRow
                    key={flag}
                    label={t(label)}
                    value={(form.flags & flag) === 0}
                    onValueChange={on =>
                        onChange({
                            ...form,
                            flags: on ? form.flags & ~flag : form.flags | flag,
                        })
                    }
                />
            ))}
        </TableRowGroup>
    )
}

/** renderDefaultNotificationSettings. */
function NotificationsGroup({ form, onChange }: Omit<SectionProps, 'guildId'>) {
    return (
        <TableRadioGroup
            title={t('serverSettings.overview.notifications')}
            description={t('serverSettings.overview.notificationsHint')}
            value={String(form.notifications)}
            onChange={next =>
                onChange({ ...form, notifications: Number(next) })
            }
        >
            <TableRadioRow
                value={String(DefaultMessageNotifications.ALL_MESSAGES)}
                label={t('serverSettings.overview.allMessages')}
            />
            <TableRadioRow
                value={String(DefaultMessageNotifications.ONLY_MENTIONS)}
                label={t('serverSettings.overview.onlyMentions')}
            />
        </TableRadioGroup>
    )
}

/** renderAFKSettings. The timeout needs a channel. */
function InactiveGroup({ guildId, form, onChange }: SectionProps) {
    return (
        <TableRowGroup
            title={t('serverSettings.overview.inactive')}
            description={t('serverSettings.overview.inactiveHint')}
        >
            <ChannelSelectRow
                guildId={guildId}
                label={t('serverSettings.overview.inactiveChannel')}
                types={AFK_CHANNEL_TYPES}
                value={form.afkChannelId}
                noneLabel={t('serverSettings.overview.noInactiveChannel')}
                onChange={afkChannelId => onChange({ ...form, afkChannelId })}
            />
            <TableRow
                label={t('serverSettings.overview.inactiveTimeout')}
                trailing={
                    <TableRowTrailingText
                        text={timeoutLabel(form.afkTimeout)}
                    />
                }
                arrow
                disabled={form.afkChannelId === null}
                onPress={() =>
                    openTimeoutSheet(afkTimeout =>
                        onChange({ ...form, afkTimeout }),
                    )
                }
            />
        </TableRowGroup>
    )
}

function EngagementForm({ guild }: { guild: Guild }) {
    const [form, setForm] = useState(formOf(guild))
    const save = useSaveGuild(guild.id, changesOf(guild, form))
    return (
        <SaveScaffold title={t('serverSettings.engagement')} save={save}>
            <SystemMessagesGroup
                guildId={guild.id}
                form={form}
                onChange={setForm}
            />
            <NotificationsGroup form={form} onChange={setForm} />
            <InactiveGroup guildId={guild.id} form={form} onChange={setForm} />
        </SaveScaffold>
    )
}

/** GuildSettingsModalOverview's system messages, default notifications and inactive settings. Needs Manage Server. */
export function EngagementScreen() {
    const guild = useSettingsGuild(Permission.MANAGE_GUILD)
    return guild && <EngagementForm guild={guild} />
}
