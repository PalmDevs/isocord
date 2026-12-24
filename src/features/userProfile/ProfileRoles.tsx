import { useSessionStore } from '../../core/react'
import { t } from '../../i18n'
import { guildsStore } from '../../stores/guilds'
import { guildRoles } from '../serverSettings/members/hierarchy'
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
    // Highest first, without @everyone.
    const roles = guild
        ? guildRoles(guild).filter(
              role => role.name && roleIds.includes(role.id),
          )
        : []
    if (roles.length === 0) return null
    return (
        <ProfileSection title={t('userProfile.roles')}>
            <RoleTags roles={roles} label={t('userProfile.roles')} />
        </ProfileSection>
    )
}
