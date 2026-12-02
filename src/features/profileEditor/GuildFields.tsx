import { useSession, useSessionStore } from '../../core/react'
import { Avatar } from '../../design/components/avatars/Avatar'
import { GuildIcon } from '../../design/components/avatars/GuildIcon'
import { TableRow } from '../../design/components/table/TableRow'
import { TableRowGroup } from '../../design/components/table/TableRowGroup'
import { t } from '../../i18n'
import { guildsStore } from '../../stores/guilds'
import { usersStore } from '../../stores/users'
import {
    GUILD_ICON_SIZE,
    showGuildListSheet,
    useOrderedGuilds,
} from './GuildListSheet'
import type { User } from '../../stores/users'

/**
 * UserSettingsEditGuildProfile's guild selector, with the main profile as its first row. Isocord's own: the reference
 * splits the two into tabs.
 */
export function ProfileSelectorRow({
    guildId,
    onSelect,
}: {
    /** The server being edited, undefined for the main profile. */
    guildId: string | undefined
    onSelect: (guildId: string | undefined) => void
}) {
    const session = useSession()
    const user = useSessionStore(
        usersStore,
        state => state.users[session.userId],
    )
    const guilds = useOrderedGuilds()
    const guild = guilds.find(item => item.id === guildId)
    if (!user) return null
    const userIcon = <Avatar user={user} size={GUILD_ICON_SIZE} />
    return (
        <TableRowGroup hasIcons>
            <TableRow
                icon={
                    guild ? (
                        <GuildIcon guild={guild} size={GUILD_ICON_SIZE} />
                    ) : (
                        userIcon
                    )
                }
                label={guild ? guild.name : t('profileEditor.mainProfile')}
                arrow
                onPress={() =>
                    showGuildListSheet({
                        title: t('profileEditor.chooseServer'),
                        guilds,
                        selectedId: guild?.id ?? null,
                        noneLabel: t('profileEditor.mainProfile'),
                        noneIcon: userIcon,
                        onSelect: id => onSelect(id ?? undefined),
                    })
                }
            />
        </TableRowGroup>
    )
}

/**
 * UserProfilePrimaryGuildEditButton: the server whose tag is shown, opening the servers that have a tag
 * (useUserAvailableGuildsWithTags). The tag is the row's second line.
 */
export function ServerTagField({
    primaryGuild,
    onChange,
}: {
    primaryGuild: User['primary_guild']
    onChange: (primaryGuild: User['primary_guild']) => void
}) {
    const tagged = useOrderedGuilds().filter(guild => guild.profile?.tag)
    const selectedId = primaryGuild?.identity_enabled
        ? (primaryGuild.identity_guild_id ?? null)
        : null
    const selected = useSessionStore(guildsStore, state =>
        selectedId ? state.guilds[selectedId] : undefined,
    )
    if (tagged.length === 0 && !selectedId) return null
    const label = selected
        ? selected.name
        : t(
              selectedId
                  ? 'profileEditor.unknownServer'
                  : 'profileEditor.selectServerTag',
          )
    return (
        <TableRowGroup
            title={t('profileEditor.serverTag')}
            hasIcons={!!selected}
        >
            <TableRow
                icon={
                    selected && (
                        <GuildIcon guild={selected} size={GUILD_ICON_SIZE} />
                    )
                }
                label={label}
                subLabel={(selectedId && primaryGuild?.tag) || undefined}
                arrow
                onPress={() =>
                    showGuildListSheet({
                        title: t('profileEditor.changeServerTag'),
                        guilds: tagged,
                        selectedId,
                        noneLabel: t('profileEditor.noServerTag'),
                        subLabel: guild => guild.profile?.tag ?? undefined,
                        onSelect: id => {
                            const guild = tagged.find(item => item.id === id)
                            onChange(
                                guild
                                    ? {
                                          identity_guild_id: guild.id,
                                          identity_enabled: true,
                                          tag: guild.profile?.tag,
                                          badge: guild.profile?.badge,
                                      }
                                    : null,
                            )
                        },
                    })
                }
            />
        </TableRowGroup>
    )
}
