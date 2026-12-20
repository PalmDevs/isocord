import { guildIconUrl } from '../../../core/discord/cdn'
import { RelationshipType } from '../../../core/discord/relationships'
import { avatarUrl } from '../../../design/components/avatars/avatarUrl'
import { guildAcronym } from '../../../design/components/avatars/guildAcronym'
import { t } from '../../../i18n'
import { displayName } from '../../../stores/users'
import { chatLink, DmLinkAction } from '../links/chatLink'
import type { MessageKey } from '../../../i18n'
import type { Guild } from '../../../stores/guilds'
import type { UserProfile } from '../../../stores/userProfiles'
import type { User } from '../../../stores/users'
import type { RowContext } from './buildRows'
import type { WelcomeAction, WelcomeRow } from './rows'

/** GuildIconPile: up to this many icons, one fewer when more servers follow in "+N". */
const MUTUAL_PILE_MAX = 5

/** Request size of a pile icon (GuildIconSizes.SMALL, 30dp). */
const MUTUAL_ICON_IMAGE_SIZE = 64

/** ChatBeginningRowDM's mutual servers: the pile's icons, its "+N" and its label, for a user with any. */
function mutualServers(
    profile: UserProfile | undefined,
    guilds: Record<string, Guild> | undefined,
): Pick<WelcomeRow, 'mutualGuilds' | 'mutualMore' | 'mutualLabel'> {
    const mutual = (profile?.mutual_guilds ?? []).flatMap(
        ({ id }) => guilds?.[id] ?? [],
    )
    if (mutual.length === 0) return {}
    const shown = mutual.slice(
        0,
        mutual.length > MUTUAL_PILE_MAX ? MUTUAL_PILE_MAX - 1 : MUTUAL_PILE_MAX,
    )
    return {
        mutualGuilds: shown.map(guild => ({
            name: guild.name,
            iconUrl: guild.icon
                ? guildIconUrl(guild.id, guild.icon, MUTUAL_ICON_IMAGE_SIZE)
                : undefined,
            acronym: guildAcronym(guild.name).slice(0, 1),
        })),
        mutualMore: mutual.length - shown.length,
        mutualLabel: t(
            mutual.length === 1
                ? 'chat.beginning.mutualServers.one'
                : 'chat.beginning.mutualServers.other',
            { count: mutual.length },
        ),
    }
}

/** ChatBeginningRowDM's RelationshipButtons: the buttons for the relationship, in the reference's order. */
function relationshipActions(
    user: User,
    relationship: number | undefined,
): Pick<WelcomeRow, 'actions' | 'request' | 'requestName'> {
    const button = (
        text: MessageKey,
        action: DmLinkAction,
        options: {
            primary?: boolean
            destructive?: boolean
            disabled?: boolean
        } = {},
    ): WelcomeAction => ({
        text: t(text),
        url: chatLink.dm(user.id, action),
        ...options,
    })
    // The reference's Block is the secondary variant; ours is destructive on purpose.
    const block = button('userProfile.block', DmLinkAction.block, {
        destructive: true,
    })
    const name = displayName(user)
    switch (relationship) {
        case RelationshipType.PENDING_INCOMING:
            return {
                request: t('chat.beginning.friendRequest', { username: name }),
                requestName: name,
                actions: [
                    button('chat.beginning.accept', DmLinkAction.accept, {
                        primary: true,
                    }),
                    button('chat.beginning.ignore', DmLinkAction.remove),
                    block,
                ],
            }
        case RelationshipType.FRIEND:
            return {
                actions: [
                    button('userProfile.removeFriend', DmLinkAction.remove),
                    block,
                ],
            }
        case RelationshipType.BLOCKED:
            return {
                actions: [button('userProfile.unblock', DmLinkAction.unblock)],
            }
        case RelationshipType.PENDING_OUTGOING:
            return {
                actions: [
                    button('chat.beginning.requestSent', DmLinkAction.add, {
                        primary: true,
                        disabled: true,
                    }),
                    block,
                ],
            }
        default:
            return {
                actions: [
                    button('chat.beginning.sendRequest', DmLinkAction.add, {
                        primary: true,
                    }),
                    block,
                ],
            }
    }
}

/** ChatBeginningRowDM: the other user's avatar and names, their mutual servers, and the relationship buttons. */
export function dmWelcomeRow(recipient: User, context: RowContext): WelcomeRow {
    const name = displayName(recipient, context.friendNickname?.(recipient.id))
    return {
        type: 'welcome',
        key: 'welcome',
        avatarUrl: avatarUrl(recipient, 256),
        title: name,
        handle: recipient.username,
        subtitle: t('chat.beginning.dm', { username: name }),
        profileUrl: chatLink.user(recipient.id),
        mutualUrl: chatLink.dm(recipient.id, DmLinkAction.mutuals),
        ...mutualServers(context.dmProfile, context.guilds),
        // A bot has the report and app buttons instead, which are not ported.
        ...(recipient.bot
            ? {}
            : relationshipActions(
                  recipient,
                  context.relationships?.[recipient.id]?.type,
              )),
    }
}
