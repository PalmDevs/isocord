import {
    InviteErrorCode,
    MAX_USER_GUILDS,
    MAX_USER_GUILDS_PREMIUM,
} from '../../../core/discord/invite'
import { parseDiscordInviteUrl } from '../../../core/discord/inviteUrl'
import { t } from '../../../i18n'
import { codeRanges, inRanges } from '../composer/parsing/shortcode'
import { inviteProfileRow } from './inviteProfile'
import { LINK_TYPES } from './markdown'
import type { Invite } from '../../../core/discord/invite'
import type { Guild } from '../../../stores/guilds'
import type { InviteEntry } from '../../../stores/invites'
import type { Message } from '../../../stores/readStates'
import type { User } from '../../../stores/users'
import type { MarkdownNode } from './markdown'
import type { InviteEmbedRow } from './rows'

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
}

/** An invite typed without `https://`, at the start of a word (`discord.gg/code`, `discord.com/invite/code`). */
const BARE_INVITE =
    /(?<=^|\s)(?:www\.)?(?:discord\.gg|(?:(?:canary\.|ptb\.)?discord(?:app)?\.com)\/invite)\/([a-z0-9-]+)/gi

const children = (node: MarkdownNode): MarkdownNode[] =>
    Array.isArray(node.content) ? node.content : []

/** findCodedLinks: the invite codes of the links in a message, once each, in order. */
function inviteCodes(content: string, nodes: MarkdownNode[]): string[] {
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
    // Bare hosts are not link nodes; findCodedLinks prefixes them before it looks.
    const code = codeRanges(content)
    for (const match of content.matchAll(BARE_INVITE)) {
        if (!inRanges(code, match.index) && match[1]) codes.add(match[1])
    }
    return [...codes]
}

/** getDescriptiveInviteError: the title and description of the errors with their own words. */
export function describeInviteError(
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
    const described = describeInviteError(entry.error?.code, sources.premium)
    return {
        header: t(
            own ? 'chat.invite.expiredHeaderOwn' : 'chat.invite.expiredHeader',
        ).toUpperCase(),
        title: described?.title ?? t('chat.invite.invalid'),
        error: true,
        subtitle: described?.description ?? entry.error?.message,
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
            return undefined
        case 'expired':
        case 'banned':
            return expiredRow(message, own, sources)
        case 'error':
            return entry.error?.code === InviteErrorCode.INVITES_DISABLED
                ? disabledRow(entry.invite)
                : erroredRow(entry, own, sources)
    }
    const { invite } = entry
    const held = invite?.guild && sources.guild(invite.guild.id)
    // Group DM and friend invites have no card yet. Every server invite gets the profile card (the reference falls back
    // to the older GuildInvite card for hubs and voice, stage and thread channels).
    return invite?.guild
        ? {
              profile: inviteProfileRow(
                  code,
                  { ...invite, guild: invite.guild },
                  // A lurker is not a member: the card still offers to join.
                  held && !held.lurking ? held : undefined,
              ),
          }
        : undefined
}

/** createCodedLinkEmbeds: the invite cards of a user message, from the links in its text. */
export function inviteEmbedRows(
    message: Message,
    nodes: MarkdownNode[],
    sources: InviteEmbedSources,
): InviteEmbedRow[] | undefined {
    const rows = inviteCodes(message.content ?? '', nodes).flatMap(code => {
        const row = inviteEmbedRow(message, code, sources)
        return row ? [row] : []
    })
    return rows.length > 0 ? rows : undefined
}
