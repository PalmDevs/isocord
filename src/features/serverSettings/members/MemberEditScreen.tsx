import { useNavigation, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import { fieldErrors } from '../../../core/api/auth'
import { Permission } from '../../../core/discord/permissions'
import { logger } from '../../../core/log'
import { useSession, useSessionStore } from '../../../core/react'
import { TextInput } from '../../../design/components/inputs/TextInput'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { t } from '../../../i18n'
import { membersStore } from '../../../stores/members'
import { useGuildPermissions } from '../../../stores/permissions'
import { displayName, usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { showToast } from '../../toasts'
import { ProfileModeration } from '../../userProfile/ProfileModeration'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { editMember } from './editMember'
import { canManageMember } from './hierarchy'
import { MemberRolesSection } from './MemberRolesSection'
import type { MemberEditParams } from './routes'

const log = logger('ServerSettings')

/** Discord's nickname limit. */
const MAX_NICKNAME_LENGTH = 32

/**
 * GuildSettingsModalMemberEdit: nickname, roles and the moderator actions of a member. The nickname and roles
 * always show, disabled where the user may not change them. Ours: Transfer Ownership is left out.
 */
export function MemberEditScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const { userId } = useRoute().params as MemberEditParams
    const guild = useSettingsGuild()
    const permissions = useGuildPermissions(guild?.id ?? '')
    const user = useSessionStore(usersStore, state => state.users[userId])
    const member = useSessionStore(
        membersStore,
        state => state.members[guild?.id ?? '']?.[userId],
    )
    const [nick, setNick] = useState(member?.nick ?? '')
    const [roles, setRoles] = useState(member?.roles ?? [])
    const [submitting, setSubmitting] = useState(false)
    const nameOf = useNameOf(guild?.id)
    if (!guild || !user || !member) return null

    const manageable = canManageMember(
        guild,
        session.userId,
        userId,
        member.roles,
    )
    const can = (bit: bigint) => (permissions & bit) === bit
    const canNick = manageable && can(Permission.MANAGE_NICKNAMES)
    // Roles skip the member's hierarchy. Only roles below ours are assignable.
    const canRoles = can(Permission.MANAGE_ROLES)
    const nickChanged = canNick && nick !== (member.nick ?? '')
    const rolesChanged =
        canRoles &&
        roles.slice().sort().join() !== member.roles.slice().sort().join()
    const save = async () => {
        setSubmitting(true)
        try {
            await editMember(session, guild.id, userId, {
                ...(nickChanged && { nick: nick || null }),
                ...(rolesChanged && { roles }),
            })
            navigation.goBack()
            showToast({ content: t('serverSettings.saved') })
        } catch (error) {
            log.warn('Could not edit the member', error)
            showToast({
                key: 'server-settings-error',
                variant: 'critical',
                content:
                    Object.values(fieldErrors(error))[0] ??
                    t('serverSettings.saveError'),
            })
        } finally {
            setSubmitting(false)
        }
    }
    return (
        <SettingsScaffold
            title={nameOf(user, member.nick)}
            trailing={
                (canNick || canRoles) && (
                    <HeaderSubmit
                        label={t('serverSettings.members.save')}
                        enabled={nickChanged || rolesChanged}
                        submitting={submitting}
                        onPress={save}
                    />
                )
            }
        >
            <TextInput
                label={t('serverSettings.members.nickname')}
                value={nick}
                maxLength={MAX_NICKNAME_LENGTH}
                placeholder={displayName(user)}
                editable={canNick}
                onChangeText={setNick}
            />
            <MemberRolesSection
                guild={guild}
                roles={roles}
                editable={canRoles}
                onChange={setRoles}
            />
            <ProfileModeration
                guildId={guild.id}
                userId={userId}
                name={nameOf(user, member.nick)}
                roles={member.roles}
                showManage={false}
            />
        </SettingsScaffold>
    )
}
