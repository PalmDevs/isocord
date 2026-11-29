import { guildIconUrl, guildSplashUrl } from '../../../core/discord/cdn'
import {
    InviteErrorCode,
    MAX_USER_GUILDS,
    MAX_USER_GUILDS_PREMIUM,
} from '../../../core/discord/invite'
import { parseDiscordInviteUrl } from '../../../core/discord/inviteUrl'
import { cdnSize } from '../../../design/components/avatars/avatarUrl'
import { guildAcronym } from '../../../design/components/avatars/guildAcronym'
import { t } from '../../../i18n'
import { chatLink } from '../links/chatLink'
import { LINK_TYPES } from './markdown'
import type { Invite } from '../../../core/discord/invite'
import type { Guild } from '../../../stores/guilds'
import type { InviteEntry } from '../../../stores/invites'
import type { Message } from '../../../stores/readStates'
import type { User } from '../../../stores/users'
import type { MarkdownNode } from './markdown'
import type { InviteEmbedRow } from './rows'

/** GuildInvite.createGuildInvite: the server icon is fetched at 128. */
const ICON_SIZE = 128
/** GuildInvite.createGuildInvite: the splash is 400 wide. */
const SPLASH_WIDTH = 400

/** What the invite cards read besides the message. */
export interface InviteEmbedSources {
    /** InviteStore.getInvite, by code. */
    invite: (code: string) => InviteEntry | undefined
    /** Asks for an invite the store does not hold yet (resolveInvite). */
    request: (code: string) => void
    guild: (id: string) => Guild | undefined
    /** UserUtils.getFormattedName: the name the author goes by here. */
    name: (user: User) => string
    userId: string
    /** canUseIncreasedGuildCap: Nitro raises the server limit. */
    premium: () => boolean
    /** The mention icon of a channel type (ChannelUtils.getChannelIcon). */
    channelIcon: (type: number) => string
}

const children = (node: MarkdownNode): MarkdownNode[] =>
    Array.isArray(node.content) ? node.content : []

/** findCodedLinks: the invite codes of the links in a message, once each, in order. */
function inviteCodes(nodes: MarkdownNode[]): string[] {
    const codes = new Set<string>()
    const visit = (list: MarkdownNode[]) => {
        for (const node of list) {
            const target = LINK_TYPES.has(node.type) ? node.target : undefined
            const code =
                typeof target === 'string'
                    ? parseDiscordInviteUrl(target)?.code
                    : undefined
            if (code) codes.add(code)
            visit(children(node))
        }
    }
    visit(nodes)
    return [...codes]
}

/** getDescriptiveInviteError: the title and description of the errors with their own words. */
function describeError(
    code: number | undefined,
    premium: () => boolean,
): { title: string; description: string } | undefined {
    switch (code) {
        case InviteErrorCode.TOO_MANY_USER_GUILDS:
            return {
                title: t('chat.invite.error.tooManyGuilds.title', {
                    quantity: premium()
                        ? MAX_USER_GUILDS_PREMIUM
                        : MAX_USER_GUILDS,
                }),
                description: t('chat.invite.error.tooManyGuilds.description'),
            }
        case InviteErrorCode.GUILD_AT_CAPACITY:
            return {
                title: t('chat.invite.error.atCapacity.title'),
                description: t('chat.invite.error.atCapacity.description'),
            }
        case InviteErrorCode.GUILD_JOIN_INVITE_LIMITED_ACCESS:
            return {
                title: t('chat.invite.error.limitedAccess.title'),
                description: t('chat.invite.error.atCapacity.description'),
            }
        case InviteErrorCode.USER_GUILD_JOIN_LARGE_GUILD_UNDERAGE_DISALLOWED:
            return {
                title: t('chat.invite.error.largeGuildUnderage.title'),
                description: t(
                    'chat.invite.error.largeGuildUnderage.description',
                ),
            }
        case InviteErrorCode.UNDER_MINIMUM_AGE:
            return {
                title: t('chat.invite.error.underMinimumAge.title'),
                description: t('chat.invite.error.underMinimumAge.description'),
            }
        case InviteErrorCode.AGE_GROUP_UNVERIFIED:
            return {
                title: t('chat.invite.error.ageUnverified.title'),
                description: t('chat.invite.error.ageUnverified.description'),
            }
        default:
            return undefined
    }
}

/** createExpiredGuildInvite: for an expired invite, or one the account is banned from. */
function expiredRow(
    message: Message,
    own: boolean,
    sources: InviteEmbedSources,
): InviteEmbedRow {
    return {
        header: t(
            own ? 'chat.invite.expiredHeaderOwn' : 'chat.invite.expiredHeader',
        ).toUpperCase(),
        title: t('chat.invite.invalid'),
        error: true,
        subtitle: own
            ? t('chat.invite.tryNew')
            : t('chat.invite.askUser', {
                  username: sources.name(message.author),
              }),
    }
}

/** createDisabledGuildInvite: a server that paused its invites. */
function disabledRow(invite: Invite | undefined): InviteEmbedRow {
    return {
        header: t('chat.invite.pausedHeader').toUpperCase(),
        title: t('chat.invite.pausedTitle'),
        error: true,
        subtitle: `${t('chat.invite.pausedSubtitle')} ${invite?.guild?.name ?? t('chat.invite.thisServer')}`,
    }
}

/** createErroredGuildInvite: a join the server refused. */
function erroredRow(
    entry: InviteEntry,
    own: boolean,
    sources: InviteEmbedSources,
): InviteEmbedRow {
    const described = describeError(entry.error?.code, sources.premium)
    return {
        header: t(
            own ? 'chat.invite.expiredHeaderOwn' : 'chat.invite.expiredHeader',
        ).toUpperCase(),
        title: described?.title ?? t('chat.invite.invalid'),
        error: true,
        subtitle: described?.description ?? entry.error?.message,
    }
}

/** createGuildInvite: the server's card with its counts and the Join button. */
function guildRow(
    code: string,
    entry: InviteEntry,
    invite: Invite & { guild: NonNullable<Invite['guild']> },
    own: boolean,
    sources: InviteEmbedSources,
): InviteEmbedRow {
    // A server we are in shows its own copy, and "Joined".
    const joinedGuild = sources.guild(invite.guild.id)
    const guild = joinedGuild ?? invite.guild
    const members = invite.approximate_member_count
    const online = invite.approximate_presence_count
    const { channel } = invite
    return {
        header: t(
            own ? 'chat.invite.headerOwn' : 'chat.invite.header',
        ).toUpperCase(),
        title: guild.name,
        subtitle: channel?.name ?? undefined,
        subtitleIcon: channel ? sources.channelIcon(channel.type) : undefined,
        thumbnailUrl: guild.icon
            ? guildIconUrl(guild.id, guild.icon, ICON_SIZE)
            : undefined,
        thumbnailText: guild.icon ? undefined : guildAcronym(guild.name),
        splashUrl: invite.guild.splash
            ? guildSplashUrl(
                  invite.guild.id,
                  invite.guild.splash,
                  cdnSize(SPLASH_WIDTH),
              )
            : undefined,
        online:
            members != null && online != null
                ? t('guildActions.onlineCount', {
                      count: online.toLocaleString(),
                  })
                : undefined,
        members:
            members != null
                ? t(
                      members === 1
                          ? 'servers.header.members.one'
                          : 'servers.header.members.other',
                      { count: members.toLocaleString() },
                  )
                : undefined,
        button: t(joinedGuild ? 'chat.invite.joined' : 'chat.invite.join'),
        disabled: Boolean(joinedGuild) || entry.state === 'accepting',
        url: chatLink.inviteEmbed(code),
    }
}

/** createInviteEmbed for one code: undefined while it is not held, and for the invites with no card yet. */
function inviteEmbedRow(
    message: Message,
    code: string,
    sources: InviteEmbedSources,
): InviteEmbedRow | undefined {
    const entry = sources.invite(code)
    if (!entry) {
        sources.request(code)
        return undefined
    }
    const own = message.author.id === sources.userId
    switch (entry.state) {
        case 'resolving':
            return { header: t('chat.invite.resolving').toUpperCase() }
        case 'expired':
        case 'banned':
            return expiredRow(message, own, sources)
        case 'error':
            return entry.error?.code === InviteErrorCode.INVITES_DISABLED
                ? disabledRow(entry.invite)
                : erroredRow(entry, own, sources)
    }
    const { invite } = entry
    // Group DM and friend invites have no card yet.
    return invite?.guild
        ? guildRow(
              code,
              entry,
              { ...invite, guild: invite.guild },
              own,
              sources,
          )
        : undefined
}

/** createCodedLinkEmbeds: the invite cards of a user message, from the links in its text. */
export function inviteEmbedRows(
    message: Message,
    nodes: MarkdownNode[],
    sources: InviteEmbedSources,
): InviteEmbedRow[] | undefined {
    const rows = inviteCodes(nodes).flatMap(code => {
        const row = inviteEmbedRow(message, code, sources)
        return row ? [row] : []
    })
    return rows.length > 0 ? rows : undefined
}
