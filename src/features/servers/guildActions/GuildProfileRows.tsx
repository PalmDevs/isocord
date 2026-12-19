import { useSession, useSessionStore } from '../../../core/react'
import {
    ActionSheetRow,
    ActionSheetRowIcon,
} from '../../../design/components/sheets/Sheet'
import { hideAllActionSheets } from '../../../design/components/sheets/sheetStore'
import { TableSwitchRow } from '../../../design/components/table/TableControlRows'
import { TableRowTrailingText } from '../../../design/components/table/TableRow'
import { t } from '../../../i18n'
import { setMyGuildTag } from '../../../stores/guildActions'
import { membersStore } from '../../../stores/members'
import {
    setGuildMessageRequestRestricted,
    setGuildRestricted,
} from '../../../stores/settings/settingsActions'
import { settingsStore } from '../../../stores/settings/settingsStore'
import { usersStore } from '../../../stores/users'
import { openEditProfile } from '../../profileEditor/routes'
import { showToast } from '../../toasts'
import type { Guild } from '../../../stores/guilds'

/** GuildActionSheetActions ChangeIdentityOption: opens the server profile editor with the nickname focused. */
export function EditProfileRow({ guildId }: { guildId: string }) {
    const session = useSession()
    const nick = useSessionStore(
        membersStore,
        state => state.members[guildId]?.[session.userId]?.nick,
    )
    return (
        <ActionSheetRow
            icon={<ActionSheetRowIcon name="PencilIcon" />}
            label={t('guildActions.editServerProfile')}
            subLabel={nick ?? undefined}
            onPress={() => {
                hideAllActionSheets()
                openEditProfile(guildId)
            }}
        />
    )
}

/** ServerTagOption: adopts the server's tag, or clears it when it is the equipped one. */
export function ServerTagRow({ guild, tag }: { guild: Guild; tag: string }) {
    const session = useSession()
    const equipped = useSessionStore(usersStore, state => {
        const primary = state.users[session.userId]?.primary_guild
        return primary?.identity_enabled === true
            ? primary.identity_guild_id === guild.id
            : false
    })
    const toggle = async () => {
        try {
            await setMyGuildTag(session, guild.id, !equipped)
        } catch {
            showToast({
                key: 'guild-tag-error',
                variant: 'critical',
                content: t('guildActions.error'),
            })
        }
    }
    return (
        <ActionSheetRow
            icon={<ActionSheetRowIcon name="TagIcon" />}
            label={t('guildActions.serverTag')}
            subLabel={tag}
            trailing={
                equipped ? undefined : (
                    <TableRowTrailingText text={t('guildActions.adoptTag')} />
                )
            }
            onPress={toggle}
        />
    )
}

/** RestrictedGuildPrivacyOption: the direct messages and message requests switches. */
export function AllowDmsRow({
    guildId,
    isHub,
}: {
    guildId: string
    isHub: boolean
}) {
    const session = useSession()
    const allowDms = useSessionStore(
        settingsStore,
        state => !(state.restrictedGuildIds ?? []).includes(guildId),
    )
    return (
        <TableSwitchRow
            icon={<ActionSheetRowIcon name="ChatIcon" />}
            label={t('guildActions.allowDms')}
            subLabel={t(
                isHub
                    ? 'guildActions.allowDmsHubDescription'
                    : 'guildActions.allowDmsDescription',
            )}
            value={allowDms}
            onValueChange={value => setGuildRestricted(session, guildId, value)}
        />
    )
}

export function AllowMessageRequestsRow({ guildId }: { guildId: string }) {
    const session = useSession()
    const allowDms = useSessionStore(
        settingsStore,
        state => !(state.restrictedGuildIds ?? []).includes(guildId),
    )
    const allowRequests = useSessionStore(
        settingsStore,
        state =>
            !(state.messageRequestRestrictedGuildIds ?? []).includes(guildId),
    )
    return (
        <TableSwitchRow
            icon={<ActionSheetRowIcon name="ChatShieldIcon" />}
            label={t('guildActions.allowMessageRequests')}
            subLabel={t('guildActions.allowMessageRequestsDescription')}
            value={allowDms && allowRequests}
            disabled={!allowDms}
            onValueChange={value =>
                setGuildMessageRequestRestricted(session, guildId, value)
            }
        />
    )
}
