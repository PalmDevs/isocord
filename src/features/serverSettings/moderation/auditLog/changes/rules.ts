import {
    GuildOnboardingMode,
    GuildScheduledEventEntityType,
    GuildScheduledEventPrivacyLevel,
    GuildScheduledEventStatus,
    IntegrationExpireBehavior,
    AuditLogChangeKey as K,
} from '../../../../../core/discord/auditLog'
import { ChannelFlags } from '../../../../../core/discord/channelFlags'
import {
    DefaultMessageNotifications,
    ExplicitContentFilter,
    MfaLevel,
    VerificationLevel,
} from '../../../../../core/discord/guild'
import { GuildInviteFlags } from '../../../../../core/discord/inviteFlags'
import type { AuditLogTarget } from '../../../../../core/discord/auditLog'
import type { AuditChange } from './context'

/** The message of a change, by its name under `serverSettings.auditLog.change`. Undefined hides the change. */
export type Rule = (change: AuditChange) => string | undefined

const text =
    (name: string): Rule =>
    () =>
        name
const setOr =
    (set: string, changed: string): Rule =>
    change =>
        change.oldValue == null ? set : changed
const clearOr =
    (cleared: string, set: string): Rule =>
    change =>
        change.newValue == null ? cleared : set
const either =
    (changed: string, set: string, removed: string): Rule =>
    ({ oldValue, newValue }) => {
        if (newValue != null) return oldValue != null ? changed : set
        return oldValue != null ? removed : undefined
    }
const toggle =
    (on: string, off: string): Rule =>
    change =>
        change.newValue ? on : off
const by =
    (names: Record<string, string>): Rule =>
    change =>
        names[String(change.newValue)]

/** Whether a change of channel `flags` turned the pin on or off. Other flags read as `other`. */
const pinned =
    (other: string): Rule =>
    ({ oldValue, newValue }) => {
        const was = Number(oldValue ?? 0) & ChannelFlags.PINNED
        const is = Number(newValue ?? 0) & ChannelFlags.PINNED
        if (was === is) return other
        return is ? 'channel.pinned' : 'channel.unpinned'
    }

const CHANNEL: Record<string, Rule> = {
    name: setOr('channel.nameSet', 'channel.nameChanged'),
    position: setOr('channel.positionSet', 'channel.positionChanged'),
    topic: either('channel.topicChanged', 'topicSet', 'channel.topicCleared'),
    bitrate: setOr('channel.bitrateSet', 'channel.bitrateChanged'),
    rtc_region: either(
        'channel.regionChanged',
        'channel.regionSet',
        'channel.regionRemoved',
    ),
    user_limit: setOr('channel.userLimitSet', 'channel.userLimitChanged'),
    rate_limit_per_user: setOr('slowmodeSet', 'channel.slowmodeChanged'),
    application_id: setOr('channel.appSet', 'channel.appChanged'),
    [K.PERMISSIONS_RESET]: text('channel.permissionsReset'),
    [K.PERMISSIONS_GRANTED]: text('channel.permissionsGranted'),
    [K.PERMISSIONS_DENIED]: text('channel.permissionsDenied'),
    nsfw: toggle('channel.nsfwOn', 'channel.nsfwOff'),
    type: setOr('channel.typeSet', 'channel.typeChanged'),
    video_quality_mode: text('channel.videoQuality'),
    default_auto_archive_duration: setOr(
        'channel.archiveSet',
        'channel.archiveChanged',
    ),
    default_thread_rate_limit_per_user: either(
        'channel.threadSlowmodeChanged',
        'channel.threadSlowmodeSet',
        'channel.threadSlowmodeDisabled',
    ),
    flags: pinned('channel.flags'),
    [K.TAG_ADD]: text('tagAdded'),
    [K.TAG_EDIT]: text('channel.tagEdited'),
    [K.TAG_DELETE]: text('tagDeleted'),
    linked_lobby: change =>
        change.newValue == null ? 'channel.lobbyUnlinked' : undefined,
}

const GUILD: Record<string, Rule> = {
    name: text('guild.name'),
    description: clearOr('guild.descriptionCleared', 'descriptionSet'),
    icon_hash: text('guild.icon'),
    splash_hash: text('guild.splash'),
    discovery_splash_hash: text('guild.discoverySplash'),
    banner_hash: clearOr('guild.bannerRemoved', 'guild.banner'),
    [K.OWNER_ID]: text('guild.owner'),
    region: text('guild.region'),
    [K.PREFERRED_LOCALE]: text('guild.locale'),
    [K.AFK_CHANNEL_ID]: clearOr('guild.afkChannelCleared', 'guild.afkChannel'),
    [K.AFK_TIMEOUT]: text('guild.afkTimeout'),
    [K.SYSTEM_CHANNEL_ID]: clearOr(
        'guild.systemChannelCleared',
        'guild.systemChannel',
    ),
    [K.RULES_CHANNEL_ID]: clearOr(
        'guild.rulesChannelCleared',
        'guild.rulesChannel',
    ),
    [K.PUBLIC_UPDATES_CHANNEL_ID]: clearOr(
        'guild.updatesChannelCleared',
        'guild.updatesChannel',
    ),
    mfa_level: by({
        [MfaLevel.NONE]: 'guild.mfaOff',
        [MfaLevel.ELEVATED]: 'guild.mfaOn',
    }),
    widget_enabled: toggle('guild.widgetOn', 'guild.widgetOff'),
    [K.WIDGET_CHANNEL_ID]: clearOr(
        'guild.widgetChannelRemoved',
        'guild.widgetChannel',
    ),
    verification_level: by({
        [VerificationLevel.NONE]: 'guild.verificationNone',
        [VerificationLevel.LOW]: 'guild.verificationLow',
        [VerificationLevel.MEDIUM]: 'guild.verificationMedium',
        [VerificationLevel.HIGH]: 'guild.verificationHigh',
        [VerificationLevel.VERY_HIGH]: 'guild.verificationVeryHigh',
    }),
    default_message_notifications: by({
        [DefaultMessageNotifications.ALL_MESSAGES]: 'guild.notifyAll',
        [DefaultMessageNotifications.ONLY_MENTIONS]: 'guild.notifyMentions',
    }),
    vanity_url_code: clearOr('guild.vanityRemoved', 'guild.vanity'),
    explicit_content_filter: by({
        [ExplicitContentFilter.DISABLED]: 'guild.filterOff',
        [ExplicitContentFilter.MEMBERS_WITHOUT_ROLES]: 'guild.filterRoleless',
        [ExplicitContentFilter.ALL_MEMBERS]: 'guild.filterAll',
    }),
    premium_progress_bar_enabled: toggle(
        'guild.boostBarOn',
        'guild.boostBarOff',
    ),
    triggered_rule_name: text('triggeredRule'),
    [K.JOIN_NOTIFICATIONS]: text('guild.joinMessages'),
    [K.PREMIUM_SUBSCRIPTIONS]: text('guild.boostMessages'),
    [K.REMINDER_NOTIFICATIONS]: text('guild.setupTips'),
    [K.JOIN_NOTIFICATION_REPLIES]: text('guild.welcomeStickers'),
}

const USER: Record<string, Rule> = {
    nick: either('user.nickChanged', 'user.nickSet', 'user.nickRemoved'),
    deaf: toggle('user.deafened', 'user.undeafened'),
    mute: toggle('user.muted', 'user.unmuted'),
    [K.ROLES_REMOVE]: text('user.rolesRemoved'),
    [K.ROLES_ADD]: text('user.rolesAdded'),
    [K.PRUNE_DELETE_DAYS]: text('user.pruneDays'),
    [K.COMMUNICATION_DISABLED_UNTIL]: either(
        'user.timeoutSet',
        'user.timeoutSet',
        'user.timeoutRemoved',
    ),
    bypasses_verification: toggle('user.verified', 'user.unverified'),
    triggered_rule_name: text('triggeredRule'),
}

const ROLE: Record<string, Rule> = {
    name: setOr('withName', 'nameChanged'),
    description: setOr('withDescription', 'descriptionChanged'),
    [K.PERMISSIONS_GRANTED]: text('role.granted'),
    [K.PERMISSIONS_DENIED]: text('role.denied'),
    [K.COLOR]: change =>
        change.newValue === '#000000' ? 'role.noColor' : 'role.color',
    [K.COLORS]: ({ newValue }) =>
        (newValue as { secondary_color?: number | null } | undefined)
            ?.secondary_color == null
            ? 'role.noGradient'
            : 'role.gradient',
    hoist: toggle('role.hoisted', 'role.notHoisted'),
    mentionable: toggle('role.mentionable', 'role.notMentionable'),
    icon_hash: text('role.icon'),
    unicode_emoji: text('role.emoji'),
}

const INVITE: Record<string, Rule> = {
    code: text('invite.code'),
    [K.CHANNEL_ID]: text('invite.channel'),
    max_uses: change =>
        change.newValue === 0 ? 'invite.unlimitedUses' : 'invite.maxUses',
    [K.MAX_AGE]: change =>
        change.never ? 'invite.neverExpires' : 'invite.maxAge',
    temporary: toggle('invite.temporaryOn', 'invite.temporaryOff'),
    flags: ({ newValue }) =>
        Number(newValue) & GuildInviteFlags.IS_GUEST_INVITE
            ? 'invite.guest'
            : undefined,
    [K.ROLE_IDS]: text('invite.roles'),
}

const EVENT_PRIVACY = by({
    [GuildScheduledEventPrivacyLevel.PUBLIC]: 'privacyPublic',
    [GuildScheduledEventPrivacyLevel.GUILD_ONLY]: 'privacyClosed',
})

const EVENT: Record<string, Rule> = {
    name: text('withName'),
    description: text('descriptionSet'),
    privacy_level: EVENT_PRIVACY,
    status: by({
        [GuildScheduledEventStatus.SCHEDULED]: 'event.scheduled',
        [GuildScheduledEventStatus.ACTIVE]: 'event.active',
        [GuildScheduledEventStatus.COMPLETED]: 'event.completed',
        [GuildScheduledEventStatus.CANCELED]: 'event.canceled',
    }),
    entity_type: by({
        [GuildScheduledEventEntityType.NONE]: 'event.linkedNothing',
        [GuildScheduledEventEntityType.STAGE_INSTANCE]: 'event.linkedStage',
        [GuildScheduledEventEntityType.VOICE]: 'event.linkedVoice',
        [GuildScheduledEventEntityType.EXTERNAL]: 'event.linkedExternal',
    }),
    [K.CHANNEL_ID]: clearOr('event.channelRemoved', 'event.channel'),
    location: clearOr('event.locationRemoved', 'event.location'),
    image_hash: clearOr('event.coverRemoved', 'event.cover'),
}

const THREAD: Record<string, Rule> = {
    name: setOr('channel.nameSet', 'channel.nameChanged'),
    archived: toggle('thread.closed', 'thread.reopened'),
    locked: toggle('thread.locked', 'thread.unlocked'),
    invitable: toggle('thread.invitable', 'thread.notInvitable'),
    auto_archive_duration: setOr('thread.archiveSet', 'thread.archiveChanged'),
    rate_limit_per_user: setOr('slowmodeSet', 'slowmodeSet'),
    flags: pinned('thread.flags'),
    [K.TAG_ADD]: text('tagAdded'),
    [K.TAG_DELETE]: text('tagDeleted'),
}

const AUTOMOD_RULE: Record<string, Rule> = {
    name: text('channel.nameSet'),
    [K.TRIGGER_TYPE]: text('automod.triggerType'),
    [K.EVENT_TYPE]: text('automod.eventType'),
    [K.ACTIONS]: text('automod.actions'),
    enabled: change =>
        (change.newValue ?? change.oldValue) === true
            ? 'automod.enabled'
            : 'automod.disabled',
    [K.EXEMPT_ROLES]: text('automod.exemptRoles'),
    [K.EXEMPT_CHANNELS]: text('automod.exemptChannels'),
    [K.TRIGGER_METADATA]: text('automod.metadata'),
    [K.ADD_KEYWORDS]: text('automod.addKeywords'),
    [K.REMOVE_KEYWORDS]: text('automod.removeKeywords'),
    [K.ADD_REGEX]: text('automod.addRegex'),
    [K.REMOVE_REGEX]: text('automod.removeRegex'),
    [K.ADD_ALLOW_LIST]: text('automod.addAllow'),
    [K.REMOVE_ALLOW_LIST]: text('automod.removeAllow'),
}

/** getChangeStrings: the message of each change key, by the entry's target type. */
export const CHANGE_RULES: Partial<
    Record<AuditLogTarget, Record<string, Rule>>
> = {
    guild: GUILD,
    channel: CHANNEL,
    overwrite: CHANNEL,
    user: USER,
    role: ROLE,
    invite: INVITE,
    thread: THREAD,
    event: EVENT,
    automodRule: AUTOMOD_RULE,
    onboardingPrompt: {
        title: setOr('prompt.titleEmpty', 'prompt.titleChanged'),
        description: setOr('descriptionSet', 'descriptionChanged'),
        options: text('prompt.answers'),
        single_select: toggle('prompt.single', 'prompt.multi'),
        required: toggle('prompt.required', 'prompt.optional'),
    },
    onboarding: {
        default_channel_ids: text('onboarding.defaultChannels'),
        enable_default_channels: toggle(
            'onboarding.channelsOn',
            'onboarding.channelsOff',
        ),
        enable_onboarding_prompts: toggle(
            'onboarding.promptsOn',
            'onboarding.promptsOff',
        ),
        enabled: toggle('onboarding.on', 'onboarding.off'),
        mode: by({
            [GuildOnboardingMode.DEFAULT]: 'onboarding.regular',
            [GuildOnboardingMode.ADVANCED]: 'onboarding.advanced',
        }),
    },
    homeSettings: {
        welcome_message: text('home.welcome'),
        new_member_actions: text('home.todos'),
        resource_channels: text('home.resources'),
    },
    webhook: {
        [K.CHANNEL_ID]: setOr('webhook.channelSet', 'webhook.channelChanged'),
        name: setOr('webhook.name', 'webhook.name'),
        avatar_hash: text('webhook.avatar'),
    },
    emoji: { name: setOr('withName', 'withName') },
    sticker: {
        name: setOr('withName', 'nameChanged'),
        tags: setOr('sticker.tagsSet', 'sticker.tagsChanged'),
        description: setOr('withDescription', 'withDescription'),
    },
    integration: {
        enable_emoticons: toggle(
            'integration.emoticonsOn',
            'integration.emoticonsOff',
        ),
        expire_behavior: by({
            [IntegrationExpireBehavior.REMOVE_ROLE]:
                'integration.expireRemoveRole',
            [IntegrationExpireBehavior.KICK]: 'integration.expireKick',
        }),
        expire_grace_period: text('integration.gracePeriod'),
    },
    stage: {
        topic: setOr('topicSet', 'topicSet'),
        privacy_level: EVENT_PRIVACY,
    },
    eventException: {
        scheduled_start_time: clearOr(
            'exception.startReset',
            'exception.start',
        ),
        scheduled_end_time: change =>
            change.newValue == null ? 'exception.endReset' : undefined,
        is_canceled: ({ oldValue, newValue }) => {
            if (oldValue == null || oldValue === newValue) return undefined
            return newValue ? 'exception.canceled' : 'exception.restored'
        },
    },
    soundboard: {
        name: setOr('withName', 'nameChanged'),
        volume: setOr('sound.volumeSet', 'sound.volumeChanged'),
        emoji_name: either(
            'sound.emojiChanged',
            'sound.emojiSet',
            'sound.emojiRemoved',
        ),
        emoji_id: either(
            'sound.customEmojiChanged',
            'sound.customEmojiSet',
            'sound.customEmojiRemoved',
        ),
    },
    voiceStatus: { status: text('voiceStatus') },
    memberVerification: {
        verification_enabled: change =>
            change.newValue === true ? 'verification.on' : 'verification.off',
        manual_approval_enabled: change =>
            change.newValue === true
                ? 'verification.manualOn'
                : 'verification.manualOff',
    },
    guildProfile: {
        description: text('profile.description'),
        brand_color_primary: text('profile.color'),
        custom_banner_hash: text('profile.banner'),
        traits: text('profile.traits'),
        game_application_ids: text('profile.games'),
        visibility: text('profile.visibility'),
        server_tag: clearOr('profile.tagDisabled', 'profile.tagUpdated'),
    },
}
