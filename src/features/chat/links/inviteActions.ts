import { ApiError } from '../../../core/api/rest'
import { logger } from '../../../core/log'
import { t } from '../../../i18n'
import { channelsStore } from '../../../stores/channels/channels'
import { joinGuild, lurkGuild } from '../../../stores/guildActions'
import { guildsStore } from '../../../stores/guilds'
import { acceptInvite, invitesStore } from '../../../stores/invites'
import { usersStore } from '../../../stores/users'
import { PremiumType } from '../../expressions/data/availability'
import { openGuildProfileSheet } from '../../guildProfile/openGuildProfileSheet'
import { toast } from '../composer/toast'
import { describeInviteError } from '../rows/inviteEmbed'
import type { Session } from '../../../core/session'

const log = logger('InviteActions')

/** Where a tapped invite card leads. */
export interface InviteTarget {
    guildId: string
    channelId: string
}

/**
 * handleTapInviteEmbedAccept: a member who has the invite's roles goes to its channel, anyone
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
    const held = session.get(guildsStore).getState().guilds[guildId]
    // A lurker joins as anyone else does.
    const guild = held?.lurking ? undefined : held
    const missingRoles = invite.roles?.some(
        role => !guild?.myRoles.includes(role.id),
    )
    if ((!guild || missingRoles) && !(await acceptInvite(session, code)))
        return undefined
    return invite.channel
        ? { guildId, channelId: invite.channel.id }
        : undefined
}

/**
 * Ours: the invite card's Preview Server button joins its server as a lurker (lurkGuildFromRoute). Returns where to
 * go, undefined when the server never came.
 */
export async function previewInvite(
    session: Session,
    code: string,
): Promise<InviteTarget | undefined> {
    const invite = session.get(invitesStore).getState().invites[code]?.invite
    if (!invite?.guild) return undefined
    const guildId = invite.guild.id
    const held = await lurkGuild(session, guildId).catch(error => {
        log.warn('Could not preview a server', error)
        return false
    })
    return held && invite.channel
        ? { guildId, channelId: invite.channel.id }
        : undefined
}

/** Returns the server a lurker previews in this channel, undefined for a member. */
export function lurkedGuildId(
    session: Session,
    channelId: string,
): string | undefined {
    const guildId = session.get(channelsStore).getState().channels[
        channelId
    ]?.guild_id
    return guildId &&
        session.get(guildsStore).getState().guilds[guildId]?.lurking
        ? guildId
        : undefined
}

/** joinGuild's refusals (JoinGuildRefusedError): the reasons with their own words, else a generic failure. */
function joinFailure(session: Session, error: unknown): string {
    const premium =
        (session.get(usersStore).getState().users[session.userId]
            ?.premium_type ?? PremiumType.NONE) !== PremiumType.NONE
    const described =
        error instanceof ApiError
            ? describeInviteError(error.code, () => premium)
            : undefined
    return described
        ? `${described.title} ${described.description}`
        : t('chat.actions.failed')
}

/** joinGuild from a previewed server (ChatInputGuardLurking, showLurkingAlert). A refusal shows as a toast. */
export async function joinPreviewedGuild(
    session: Session,
    guildId: string,
): Promise<void> {
    try {
        await joinGuild(session, guildId)
    } catch (error) {
        log.warn('Could not join a previewed server', error)
        toast(joinFailure(session, error))
    }
}

/**
 * handleTapInviteEmbed: the card opens its server's profile sheet. Its button joins as the card's own does
 * (`join`).
 */
export function openInviteProfile(
    session: Session,
    code: string,
    join: () => void,
): void {
    const guildId = session.get(invitesStore).getState().invites[code]?.invite
        ?.guild?.id
    if (guildId) openGuildProfileSheet(guildId, { code, join })
}
