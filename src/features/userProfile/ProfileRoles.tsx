import { useSessionStore } from '../../core/react'
import { t } from '../../i18n'
import { guildsStore } from '../../stores/guilds'
import { ProfileSection } from './ProfileSection'
import { RoleTags } from './RoleTags'

/** UserProfileRolesCard: the member's roles as tags. */
export function ProfileRoles({
    guildId,
    roleIds,
}: {
    guildId: string
    roleIds: string[]
}) {
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    // @everyone has the guild's id and is not shown.
    const roles = roleIds.flatMap(id => {
        const role = guild?.roles[id]
        return role?.name && id !== guildId ? [role] : []
    })
    if (roles.length === 0) return null
    return (
        <ProfileSection title={t('userProfile.roles')}>
            <RoleTags roles={roles} label={t('userProfile.roles')} />
        </ProfileSection>
    )
}
