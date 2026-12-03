import { ChannelType } from '../../../core/discord/channelType'
import { hasMessage, t } from '../../../i18n'
import { PERMISSION_BITS } from '../../serverSettings/roles/permissionGroups'
import type { MessageKey } from '../../../i18n'
import type { PermissionName } from '../../serverSettings/roles/permissionGroups'
import type { PermissionSection } from '../../serverSettings/shared/PermissionList'

/** Which of getChannelPermissionSpecMap's texts a channel type reads. */
type Kind = 'category' | 'voice' | 'stage' | 'forum' | 'announcement' | 'text'

/** The kinds whose text is used when a kind has none of its own. */
const FALLBACK: Record<Kind, Kind[]> = {
    category: ['category'],
    voice: ['voice'],
    stage: ['stage', 'voice'],
    forum: ['forum'],
    announcement: ['announcement'],
    text: [],
}

function kindOf(type: number): Kind {
    switch (type) {
        case ChannelType.GUILD_CATEGORY:
            return 'category'
        case ChannelType.GUILD_VOICE:
            return 'voice'
        case ChannelType.GUILD_STAGE_VOICE:
            return 'stage'
        case ChannelType.GUILD_FORUM:
        case ChannelType.GUILD_MEDIA:
            return 'forum'
        case ChannelType.GUILD_ANNOUNCEMENT:
            return 'announcement'
        default:
            return 'text'
    }
}

/** Returns the first message of `base` written for `kind`, or `base` itself. */
function variantOf(base: string, kind: Kind): string {
    for (const key of [...FALLBACK[kind].map(v => `${base}.${v}`), base])
        if (hasMessage(key)) return t(key)
    throw new Error(`No message for ${base}`)
}

const PREFIX = 'channelPermissions.permission'

/** VIEW_CHANNEL and CONNECT tell @everyone that turning them off makes the channel private. */
const EVERYONE_TEXT: ReadonlySet<PermissionName> = new Set([
    'VIEW_CHANNEL',
    'CONNECT',
])

/** One permission's title and description for a channel type (getChannelPermissionSpecMap). */
function itemOf(name: PermissionName, kind: Kind, everyone: boolean) {
    const description =
        everyone && EVERYONE_TEXT.has(name)
            ? variantOf(`${PREFIX}.${name}.everyone`, kind)
            : variantOf(`${PREFIX}.${name}.description`, kind)
    return {
        name,
        bit: PERMISSION_BITS[name],
        title: variantOf(`${PREFIX}.${name}.title`, kind),
        description: description.replace(
            '{keybind}',
            t('channelPermissions.keybind'),
        ),
    }
}

/** PermissionUtils.generateChannelTextSection, without the experiments' Use External Sounds and official messages. */
const TEXT: PermissionName[] = [
    'SEND_MESSAGES',
    'SEND_MESSAGES_IN_THREADS',
    'CREATE_PUBLIC_THREADS',
    'CREATE_PRIVATE_THREADS',
    'EMBED_LINKS',
    'ATTACH_FILES',
    'ADD_REACTIONS',
    'USE_EXTERNAL_EMOJIS',
    'USE_EXTERNAL_STICKERS',
    'MENTION_EVERYONE',
    'MANAGE_MESSAGES',
    'PIN_MESSAGES',
    'BYPASS_SLOWMODE',
    'MANAGE_THREADS',
    'READ_MESSAGE_HISTORY',
    'SEND_TTS_MESSAGES',
    'SEND_VOICE_MESSAGES',
    'SEND_POLLS',
]

/** generateChannelVoiceChatSection, without the experiment's Use External Sounds. */
const VOICE_CHAT: PermissionName[] = [
    'SEND_MESSAGES',
    'EMBED_LINKS',
    'ATTACH_FILES',
    'ADD_REACTIONS',
    'USE_EXTERNAL_EMOJIS',
    'USE_EXTERNAL_STICKERS',
    'MENTION_EVERYONE',
    'MANAGE_MESSAGES',
    'BYPASS_SLOWMODE',
    'READ_MESSAGE_HISTORY',
    'SEND_TTS_MESSAGES',
    'SEND_VOICE_MESSAGES',
    'SEND_POLLS',
]

/** generateChannelVoiceSection. */
const VOICE: PermissionName[] = [
    'CONNECT',
    'SPEAK',
    'STREAM',
    'USE_SOUNDBOARD',
    'USE_EXTERNAL_SOUNDS',
    'USE_VAD',
    'PRIORITY_SPEAKER',
    'MUTE_MEMBERS',
    'DEAFEN_MEMBERS',
    'MOVE_MEMBERS',
    'SET_VOICE_CHANNEL_STATUS',
]

const GENERAL: PermissionName[] = [
    'VIEW_CHANNEL',
    'MANAGE_CHANNELS',
    'MANAGE_ROLES',
    'MANAGE_WEBHOOKS',
]
const MEMBERSHIP: PermissionName[] = ['CREATE_INSTANT_INVITE']
const APPS: PermissionName[] = [
    'USE_APPLICATION_COMMANDS',
    'USE_EMBEDDED_ACTIVITIES',
    'USE_EXTERNAL_APPS',
]
const STAGE: PermissionName[] = ['REQUEST_TO_SPEAK', 'MENTION_EVERYONE']
/** generateChannelStageVoiceSection, with stage video on. */
const STAGE_VOICE: PermissionName[] = [
    'CONNECT',
    'STREAM',
    'MUTE_MEMBERS',
    'MOVE_MEMBERS',
]
const EVENTS: PermissionName[] = ['CREATE_EVENTS', 'MANAGE_EVENTS']

const without = (names: PermissionName[], ...left: PermissionName[]) =>
    names.filter(name => !left.includes(name))

/** The sections of a channel type, as titles and permission names. */
function layoutOf(type: number): [MessageKey, PermissionName[]][] {
    switch (type) {
        case ChannelType.GUILD_CATEGORY:
            return [
                ['channelPermissions.section.generalCategory', GENERAL],
                ['channelPermissions.section.membership', MEMBERSHIP],
                ['channelPermissions.section.text', TEXT],
                ['channelPermissions.section.voice', VOICE],
                ['channelPermissions.section.apps', APPS],
                ['channelPermissions.section.stage', STAGE],
                ['channelPermissions.section.events', EVENTS],
            ]
        case ChannelType.GUILD_VOICE:
            return [
                ['channelPermissions.section.general', GENERAL],
                ['channelPermissions.section.membership', MEMBERSHIP],
                ['channelPermissions.section.voice', VOICE],
                ['channelPermissions.section.voiceChat', VOICE_CHAT],
                ['channelPermissions.section.events', EVENTS],
                ['channelPermissions.section.apps', APPS],
            ]
        case ChannelType.GUILD_STAGE_VOICE:
            return [
                [
                    'channelPermissions.section.general',
                    without(GENERAL, 'MANAGE_WEBHOOKS'),
                ],
                ['channelPermissions.section.membership', MEMBERSHIP],
                ['channelPermissions.section.voice', STAGE_VOICE],
                ['channelPermissions.section.stage', STAGE],
                ['channelPermissions.section.events', EVENTS],
                ['channelPermissions.section.voiceChat', VOICE_CHAT],
                [
                    'channelPermissions.section.apps',
                    without(APPS, 'USE_EMBEDDED_ACTIVITIES'),
                ],
            ]
        case ChannelType.GUILD_FORUM:
        case ChannelType.GUILD_MEDIA:
            return [
                ['channelPermissions.section.general', GENERAL],
                ['channelPermissions.section.membership', MEMBERSHIP],
                [
                    type === ChannelType.GUILD_MEDIA
                        ? 'channelPermissions.section.media'
                        : 'channelPermissions.section.forum',
                    without(
                        TEXT,
                        'CREATE_PUBLIC_THREADS',
                        'CREATE_PRIVATE_THREADS',
                    ),
                ],
                ['channelPermissions.section.apps', APPS],
            ]
        default:
            return [
                ['channelPermissions.section.general', GENERAL],
                ['channelPermissions.section.membership', MEMBERSHIP],
                [
                    'channelPermissions.section.text',
                    type === ChannelType.GUILD_ANNOUNCEMENT
                        ? without(TEXT, 'CREATE_PRIVATE_THREADS')
                        : TEXT,
                ],
                ['channelPermissions.section.apps', APPS],
            ]
    }
}

/**
 * PermissionSpecUtils.generateChannelPermissionSpec: the override sections of a channel type. `everyone` picks
 * @everyone's texts for View Channel and Connect. Stage sections show in every category (no eligibility check).
 */
export function channelPermissionSpec(
    type: number,
    everyone: boolean,
): PermissionSection[] {
    const kind = kindOf(type)
    return layoutOf(type).map(([title, names]) => ({
        title: t(title),
        items: names.map(name => itemOf(name, kind, everyone)),
    }))
}
