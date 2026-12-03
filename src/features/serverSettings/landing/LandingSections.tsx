import { useNavigation } from '@react-navigation/native'
import { GuildFeature } from '../../../core/discord/guild'
import {
    MEMBERS_PAGE_PERMISSIONS,
    Permission,
} from '../../../core/discord/permissions'
import { useSession } from '../../../core/react'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { openIntegrations } from '../../integrationSettings'
import { confirmDeleteGuild } from '../deleteGuild'
import { SERVER_SETTINGS_ROUTES as ROUTES } from '../routes'
import { SettingsRow } from './SettingsRow'
import type { Guild } from '../../../stores/guilds'

/** The props of every section: the server and a test of the user's server-wide permissions. */
interface SectionProps {
    guild: Guild
    has: (permission: bigint) => boolean
}

/**
 * The first section, titled with the server's name: its profile, channels, engagement, access and boost perks.
 * Channels needs Manage Channels (GuildSettingsModalLanding's canManageChannels), the rest Manage Server.
 */
export function ServerSection({ guild, has }: SectionProps) {
    const canManage = has(Permission.MANAGE_GUILD)
    const canChannels = has(Permission.MANAGE_CHANNELS)
    if (!canManage && !canChannels) return null
    return (
        <TableRowGroup title={guild.name} hasIcons>
            {canManage && (
                <SettingsRow
                    guildId={guild.id}
                    icon="ServerIcon"
                    label={t('serverSettings.profile')}
                    route={ROUTES.profile}
                />
            )}
            {canChannels && (
                <SettingsRow
                    guildId={guild.id}
                    icon="ChannelListIcon"
                    label={t('serverSettings.channels')}
                    route={ROUTES.channels}
                />
            )}
            {canManage && (
                <>
                    <SettingsRow
                        guildId={guild.id}
                        icon="BellIcon"
                        label={t('serverSettings.engagement')}
                        route={ROUTES.engagement}
                    />
                    <SettingsRow
                        guildId={guild.id}
                        icon="LockIcon"
                        label={t('serverSettings.access')}
                        route={ROUTES.access}
                    />
                    <SettingsRow
                        guildId={guild.id}
                        icon="BoostTier3Icon"
                        label={t('serverSettings.boostPerks')}
                        route={ROUTES.boostPerks}
                    />
                </>
            )}
        </TableRowGroup>
    )
}

/** ExpressionSection. Uploading needs CREATE_GUILD_EXPRESSIONS, editing others' needs MANAGE_GUILD_EXPRESSIONS. */
export function ExpressionSection({ guild, has }: SectionProps) {
    if (
        !has(
            Permission.MANAGE_GUILD_EXPRESSIONS |
                Permission.CREATE_GUILD_EXPRESSIONS,
        )
    )
        return null
    return (
        <TableRowGroup title={t('serverSettings.expression')} hasIcons>
            <SettingsRow
                guildId={guild.id}
                icon="ReactionIcon"
                label={t('serverSettings.emoji')}
                route={ROUTES.emoji}
            />
            <SettingsRow
                guildId={guild.id}
                icon="StickerIcon"
                label={t('serverSettings.stickers')}
                route={ROUTES.stickers}
            />
            <SettingsRow
                guildId={guild.id}
                icon="SoundboardIcon"
                label={t('serverSettings.soundboard')}
            />
        </TableRowGroup>
    )
}

/**
 * PeopleSection, each row by permission. Ours: Members needs canAccessMemberSafetyPage's permissions, while the
 * reference's mobile landing always shows it.
 */
export function PeopleSection({ guild, has }: SectionProps) {
    // The whole section: these permissions include those of Roles and Invites.
    if (!has(MEMBERS_PAGE_PERMISSIONS)) return null
    return (
        <TableRowGroup title={t('serverSettings.people')} hasIcons>
            <SettingsRow
                guildId={guild.id}
                icon="GroupIcon"
                label={t('serverSettings.members')}
                route={ROUTES.members}
            />
            {has(Permission.MANAGE_ROLES) && (
                <SettingsRow
                    guildId={guild.id}
                    icon="ShieldUserIcon"
                    label={t('serverSettings.roles')}
                    route={ROUTES.roles}
                />
            )}
            {has(Permission.MANAGE_GUILD) && (
                <SettingsRow
                    guildId={guild.id}
                    icon="LinkIcon"
                    label={t('serverSettings.invites')}
                    route={ROUTES.invites}
                />
            )}
        </TableRowGroup>
    )
}

/**
 * SettingsSection's Integrations row, in its own Apps section. Ours: Manage Webhooks only, since the page has no
 * Twitch, YouTube or linked lobby rows that Manage Server alone would show.
 */
export function AppsSection({ guild, has }: SectionProps) {
    const navigation = useNavigation()
    if (!has(Permission.MANAGE_WEBHOOKS)) return null
    return (
        <TableRowGroup title={t('serverSettings.apps')} hasIcons>
            <TableRow
                icon={<TableRowIcon name="PuzzlePieceIcon" />}
                label={t('serverSettings.integrations')}
                arrow
                onPress={() =>
                    openIntegrations(navigation, { guildId: guild.id })
                }
            />
        </TableRowGroup>
    )
}

/** ModerationSection: Safety Setup, Audit Log and Bans. */
export function ModerationSection({ guild, has }: SectionProps) {
    const canManage = has(Permission.MANAGE_GUILD)
    const canAudit = has(Permission.VIEW_AUDIT_LOG)
    const canBan = has(Permission.BAN_MEMBERS) || canAudit
    if (!canManage && !canAudit && !canBan) return null
    return (
        <TableRowGroup title={t('serverSettings.moderation')} hasIcons>
            {canManage && (
                <SettingsRow
                    guildId={guild.id}
                    icon="ShieldLockIcon"
                    label={t('serverSettings.safetySetup')}
                    route={ROUTES.safety}
                />
            )}
            {canAudit && (
                <SettingsRow
                    guildId={guild.id}
                    icon="ClipboardListIcon"
                    label={t('serverSettings.auditLog')}
                    route={ROUTES.auditLog}
                />
            )}
            {canBan && (
                <SettingsRow
                    guildId={guild.id}
                    icon="HammerIcon"
                    label={t('serverSettings.bans')}
                    route={ROUTES.bans}
                />
            )}
        </TableRowGroup>
    )
}

/**
 * CommunitySection. A server without COMMUNITY offers Enable Community instead. Server Insights also shows to
 * VIEW_GUILD_ANALYTICS alone, as the reference's non-manage branch does. Ours: only on a discoverable server.
 */
export function CommunitySection({ guild, has }: SectionProps) {
    const canManage = has(Permission.MANAGE_GUILD)
    const community = guild.features?.includes(GuildFeature.COMMUNITY) ?? false
    const canInsights = community && has(Permission.VIEW_GUILD_ANALYTICS)
    if (!canManage && !canInsights) return null
    return (
        <TableRowGroup title={t('serverSettings.community')} hasIcons>
            {canManage &&
                (community ? (
                    <SettingsRow
                        guildId={guild.id}
                        icon="TreehouseIcon"
                        label={t('serverSettings.communityOverview')}
                        route={ROUTES.community}
                    />
                ) : (
                    // Deferred: the Enable Community flow (EnableCommunityModal).
                    <SettingsRow
                        guildId={guild.id}
                        icon="TreehouseIcon"
                        label={t('serverSettings.enableCommunity')}
                    />
                ))}
            {canManage && community && (
                <SettingsRow
                    guildId={guild.id}
                    icon="CompassIcon"
                    label={t('serverSettings.onboarding')}
                />
            )}
            {canInsights && (
                <SettingsRow
                    guildId={guild.id}
                    icon="AnalyticsIcon"
                    label={t('serverSettings.insights')}
                    route={ROUTES.insights}
                />
            )}
            {canManage && (
                <SettingsRow
                    guildId={guild.id}
                    icon="GlobeEarthIcon"
                    label={t('serverSettings.webPage')}
                />
            )}
        </TableRowGroup>
    )
}

/** Server Template, and Delete Server for the owner (renderDeleteGuild). */
export function ManageSection({ guild, has }: SectionProps) {
    const session = useSession()
    const isOwner = guild.ownerId === session.userId
    const canManage = has(Permission.MANAGE_GUILD)
    if (!canManage && !isOwner) return null
    return (
        <TableRowGroup title={t('serverSettings.manage')} hasIcons>
            {canManage && (
                <SettingsRow
                    guildId={guild.id}
                    icon="CopyIcon"
                    label={t('serverSettings.template')}
                    route={ROUTES.template}
                />
            )}
            {isOwner && (
                <TableRow
                    variant="danger"
                    icon={<TableRowIcon name="TrashIcon" variant="danger" />}
                    label={t('serverSettings.deleteServer')}
                    onPress={() => confirmDeleteGuild(session, guild)}
                />
            )}
        </TableRowGroup>
    )
}
