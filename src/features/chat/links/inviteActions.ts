import { guildsStore } from '../../../stores/guilds'
import { acceptInvite, invitesStore } from '../../../stores/invites'
import type { Session } from '../../../core/session'

/** Where a tapped invite card leads. */
export interface InviteTarget {
    guildId: string
    channelId: string
}

/**
 * handleTapInviteEmbed and handleTapInviteEmbedAccept: a member who has the invite's roles goes to its channel, anyone
 * else accepts the invite first (an account write). Undefined when there is nowhere to go, or the accept failed (the
 * card then shows why).
 */
export async function tapInviteEmbed(
    session: Session,
    code: string,
): Promise<InviteTarget | undefined> {
    const invite = session.get(invitesStore).getState().invites[code]?.invite
    if (!invite?.guild) return undefined
    const { id: guildId } = invite.guild
    const guild = session.get(guildsStore).getState().guilds[guildId]
    const missingRoles = invite.roles?.some(
        role => !guild?.myRoles.includes(role.id),
    )
    if ((!guild || missingRoles) && !(await acceptInvite(session, code)))
        return undefined
    return invite.channel
        ? { guildId, channelId: invite.channel.id }
        : undefined
}
