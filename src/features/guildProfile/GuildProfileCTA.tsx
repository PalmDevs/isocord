import { canPreviewGuild, GuildFeature } from '../../core/discord/guild'
import { useSession, useSessionStore } from '../../core/react'
import { navigateRoot } from '../../core/rootNavigation'
import { Button } from '../../design/components/buttons/Button'
import { hideAllActionSheets } from '../../design/components/sheets/sheetStore'
import { t } from '../../i18n'
import { lurkGuild } from '../../stores/guildActions'
import { guildsStore } from '../../stores/guilds'
import { invitesStore } from '../../stores/invites'
import { usersStore } from '../../stores/users'
import { toast } from '../chat/composer/toast'
import { closePanels } from '../chat/links/openChannel'
import { openEditProfile } from '../profileEditor/routes'
import { selectGuild } from '../servers/store'
import type { GuildProfile } from '../../core/discord/guildProfile'
import type { Session } from '../../core/session'

/** The invite a profile was opened from, and what joins through it (the card's own Join button). */
export interface ProfileInvite {
    code: string
    join: () => void
}

/** useGuildProfileCTA's CTATypes. Not done: HAS_APPLICATION and APPLY_TO_JOIN (no join requests here). */
type ProfileCta = 'goToServer' | 'adoptTag' | 'join' | 'acceptRoles' | 'lurk'

/** transitionToGuild: shows the server in the Servers tab, closing what is over it. */
export function goToServer(session: Session, guildId: string): void {
    hideAllActionSheets()
    selectGuild(session, guildId)
    closePanels()
    navigateRoot('main', { screen: 'servers' })
}

/** useGuildProfileCTA: what the profile's button does for this user. Undefined for no button. */
function useProfileCta(
    guildId: string,
    profile: GuildProfile,
    invite: ProfileInvite | undefined,
): ProfileCta | undefined {
    const session = useSession()
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const wearsTag = useSessionStore(usersStore, state => {
        const primary = state.users[session.userId]?.primary_guild
        return (
            primary?.identity_enabled === true &&
            primary.identity_guild_id === guildId
        )
    })
    // A banned or expired invite joins nothing.
    const inviteRoles = useSessionStore(invitesStore, state => {
        const entry = invite ? state.invites[invite.code] : undefined
        return entry?.state === 'resolved' || entry?.state === 'error'
            ? (entry.invite?.roles ?? null)
            : undefined
    })
    const validInvite = inviteRoles !== undefined
    // getGuildProfileCTAType: a lurker is no member. Without an invite, LURK_DISCOVERABLE previews the server; it
    // asks for DISCOVERABLE, ours for PREVIEW_ENABLED.
    if (!guild || guild.lurking) {
        if (validInvite) return 'join'
        return canPreviewGuild({ features: profile.features ?? undefined })
            ? 'lurk'
            : undefined
    }
    if (invite) {
        const missingRoles = inviteRoles?.some(
            role => !guild.myRoles.includes(role.id),
        )
        return missingRoles ? 'acceptRoles' : 'goToServer'
    }
    // GuildTagUtils.guildSupportsTags.
    const supportsTags = guild.features?.includes(GuildFeature.GUILD_TAGS)
    return profile.tag && !wearsTag && supportsTags ? 'adoptTag' : 'goToServer'
}

/** GuildDiscoveryUtils.startLurking: previews the server, then shows it. */
async function previewServer(session: Session, guildId: string) {
    hideAllActionSheets()
    const held = await lurkGuild(session, guildId).catch(() => false)
    if (held) goToServer(session, guildId)
    else toast(t('chat.actions.failed'))
}

/** GuildProfileCTA: the large button under the profile. */
export function GuildProfileCTA({
    guildId,
    profile,
    invite,
}: {
    guildId: string
    profile: GuildProfile
    invite?: ProfileInvite
}) {
    const session = useSession()
    const cta = useProfileCta(guildId, profile, invite)
    if (!cta) return null
    const join = () => {
        hideAllActionSheets()
        invite?.join()
    }
    const { text, onPress } = {
        goToServer: {
            text: t('guildProfile.goToServer'),
            onPress: () => goToServer(session, guildId),
        },
        adoptTag: {
            text: t('guildActions.adoptTag'),
            // handleGoToTagSettings: the profile editor, where the tag is picked.
            onPress: () => {
                hideAllActionSheets()
                openEditProfile()
            },
        },
        join: { text: t('chat.invite.join'), onPress: join },
        acceptRoles: { text: t('chat.invite.accept'), onPress: join },
        lurk: {
            text: t('chat.invite.join'),
            onPress: () => void previewServer(session, guildId),
        },
    }[cta]
    return (
        <Button size="lg" variant="active" grow text={text} onPress={onPress} />
    )
}
