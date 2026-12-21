import { ChannelType } from '../../../../core/discord/channelType'
import {
    AUTOMOD_QUARANTINED_PROFILE,
    GuildMemberFlags,
    hasVerificationGate,
} from '../../../../core/discord/guild'
import { verificationFailure } from '../../../../core/discord/guildVerification'
import { canStartThread } from '../../../../core/discord/permissions'
import type { VerificationFailure } from '../../../../core/discord/guildVerification'
import type { Channel } from '../../../../stores/channels/channels'
import type { Guild } from '../../../../stores/guilds'
import type { User } from '../../../../stores/users'

/** Why the chat input gives way to a notice. */
export type Guard =
    | {
          kind:
              | 'systemDm'
              | 'pendingMember'
              | 'threadsOnly'
              | 'readonly'
              | 'followAnnouncement'
      }
    | { kind: 'blocked'; userId: string }
    /** ChatInputGuardLurking: a previewed server. `announcement`: Follow comes first, Join after it. */
    | { kind: 'lurking'; announcement: boolean }
    | { kind: 'timedOut'; deadline: number }
    /** `tag`: the server tag is at fault, not the per-server profile. */
    | { kind: 'quarantined'; tag: boolean }
    | VerificationFailure

export interface GuardInput {
    channel: Channel
    /** The user a DM is with. */
    recipient: User | undefined
    recipientBlocked: boolean
    guild: Guild | undefined
    me: User | undefined
    /** The user's bits in the channel, and whether they allow sending there. */
    permissions: bigint
    canSend: boolean
    thread: boolean
    now: number
}

/** CommunicationDisabledUtils.isCommunicationDisabled: when the user's timeout ends, undefined without one. */
export function timeoutEnd(
    guild: Pick<Guild, 'myTimeoutUntil'> | undefined,
    now: number,
): number | undefined {
    const until = guild?.myTimeoutUntil
    const end = until ? Date.parse(until) : 0
    return end > now ? end : undefined
}

function guildGuard(
    { guild, me, channel, permissions, canSend, thread, now }: GuardInput,
    flags: number,
): Guard | undefined {
    if (!guild || !me) return undefined
    if (guild.lurking)
        return {
            kind: 'lurking',
            announcement: channel.type === ChannelType.GUILD_ANNOUNCEMENT,
        }
    if (hasVerificationGate(guild)) return { kind: 'pendingMember' }
    const deadline = timeoutEnd(guild, now)
    if (deadline !== undefined) return { kind: 'timedOut', deadline }
    if (flags & AUTOMOD_QUARANTINED_PROFILE)
        return {
            kind: 'quarantined',
            // getAutomodReason: the tag only when nothing else is at fault.
            tag:
                (flags & AUTOMOD_QUARANTINED_PROFILE) ===
                GuildMemberFlags.AUTOMOD_QUARANTINED_SERVER_TAG,
        }
    const unverified = verificationFailure(guild, me, now)
    if (unverified) return unverified
    // A read-only thread keeps the input, which says so.
    if (canSend || thread) return undefined
    // isReadonlyAnnouncementsChannel: ChatInputGuardLurking offers to follow it.
    if (channel.type === ChannelType.GUILD_ANNOUNCEMENT)
        return { kind: 'followAnnouncement' }
    // canStartThread: the reference asks for the permission alone, which voice channels can have too.
    return {
        kind: canStartThread(channel, permissions) ? 'threadsOnly' : 'readonly',
    }
}

/**
 * ChatInputGuardWrapper: what stands in for the chat input, in its order. Left out, as their features are missing:
 * message requests, lobbies, quarantined accounts, verification roles, lurking from a hub or a game profile.
 */
export function guardOf(input: GuardInput): Guard | undefined {
    const { channel, recipient, recipientBlocked, guild } = input
    if (channel.type === ChannelType.DM) {
        if (recipient?.system) return { kind: 'systemDm' }
        return recipient && recipientBlocked
            ? { kind: 'blocked', userId: recipient.id }
            : undefined
    }
    return guildGuard(input, guild?.myMemberFlags ?? 0)
}
