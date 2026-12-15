/** REST paths of the Discord API, relative to API_BASE. */
export const Endpoint = {
    experiments: '/experiments',
    login: '/auth/login',
    logout: '/auth/logout',
    mfa: (method: string) => `/auth/mfa/${method}`,
    mfaSmsSend: '/auth/mfa/sms/send',
    /** FINISH_MFA_CHECK: trades a code for the token of an action that needs two-factor auth. */
    mfaFinish: '/mfa/finish',
    /** GUILD_MFA: whether moderators of the server need two-factor auth. */
    guildMfa: (guildId: string) => `/guilds/${guildId}/mfa`,
    /** GUILD_INCIDENT_ACTIONS: pauses a server's invites and DMs. */
    guildIncidentActions: (guildId: string) =>
        `/guilds/${guildId}/incident-actions`,
    me: '/users/@me',
    myChannels: '/users/@me/channels',
    /** USER_SET_GUILD_IDENTITY: adopts or clears a server tag. */
    myClan: '/users/@me/clan',
    myGuild: (guildId: string) => `/users/@me/guilds/${guildId}`,
    /** SET_GUILD_MEMBER: updates the current user's server profile (e.g. nickname). */
    myGuildMember: (guildId: string) => `/guilds/${guildId}/members/@me`,
    /** USER_GUILD_PROFILE for the current user: the per-server pronouns, bio, banner and theme. */
    myGuildProfile: (guildId: string) => `/guilds/${guildId}/profile/@me`,
    notificationCenterItems: '/users/@me/notification-center/items',
    notificationCenterItem: (itemId: string) =>
        `/users/@me/notification-center/items/${itemId}`,
    notificationCenterItemAck: (itemId: string) =>
        `/users/@me/notification-center/items/${itemId}/ack`,
    /** ACCOUNT_NOTIFICATION_SETTINGS */
    accountNotificationSettings: '/users/@me/notification-settings',
    myGuildSettings: (guildId: string) =>
        `/users/@me/guilds/${guildId}/settings`,
    settingsProto: (type: number) => `/users/@me/settings-proto/${type}`,
    searchTabsDms: '/users/@me/messages/search/tabs',
    searchTabsChannel: (channelId: string) =>
        `/channels/${channelId}/messages/search/tabs`,
    searchTabsGuild: (guildId: string) =>
        `/guilds/${guildId}/messages/search/tabs`,
    stickerPacks: '/sticker-packs',
    /** GIFS_SEARCH, GIFS_TRENDING, GIFS_TRENDING_GIFS, GIFS_SUGGEST and GIFS_SELECT. */
    gifsSearch: '/gifs/search',
    gifsTrending: '/gifs/trending',
    gifsTrendingGifs: '/gifs/trending-gifs',
    gifsSuggest: '/gifs/suggest',
    gifsSelect: '/gifs/select',
    /** APPLICATION_COMMAND_INDEX_CHANNEL, _GUILD and _USER. */
    commandIndexChannel: (channelId: string) =>
        `/channels/${channelId}/application-command-index`,
    commandIndexGuild: (guildId: string) =>
        `/guilds/${guildId}/application-command-index`,
    commandIndexUser: '/users/@me/application-command-index',
    preloadMessages: '/channels/preload-messages',
    channel: (channelId: string) => `/channels/${channelId}`,
    /** THREAD_MEMBER: the user's own membership of a thread (POST joins, DELETE leaves). */
    myThreadMember: (threadId: string) =>
        `/channels/${threadId}/thread-members/@me`,
    /** THREAD_MEMBER_SETTINGS. */
    myThreadMemberSettings: (threadId: string) =>
        `/channels/${threadId}/thread-members/@me/settings`,
    /** GUILDS: creates a server. */
    guilds: '/guilds',
    /** GUILD_CHANNELS: creates (POST) a guild channel, used to duplicate one. */
    guildChannels: (guildId: string) => `/guilds/${guildId}/channels`,
    guildPreview: (guildId: string) => `/guilds/${guildId}/preview`,
    channelInvites: (channelId: string) => `/channels/${channelId}/invites`,
    /** CHANNEL_WEBHOOKS: GET lists, POST creates the channel's webhooks. */
    channelWebhooks: (channelId: string) => `/channels/${channelId}/webhooks`,
    /** CHANNEL_FOLLOWERS: follows an announcement channel into a `webhook_channel_id`. */
    channelFollowers: (channelId: string) => `/channels/${channelId}/followers`,
    /** GUILD_WEBHOOKS: the server's webhooks. */
    guildWebhooks: (guildId: string) => `/guilds/${guildId}/webhooks`,
    /** WEBHOOK: PATCH edits, DELETE removes. */
    webhook: (webhookId: string) => `/webhooks/${webhookId}`,
    /** CHANNEL_PERMISSIONS_OVERWRITE: PUT sets, DELETE clears one role's or member's overwrite. */
    channelPermission: (channelId: string, overwriteId: string) =>
        `/channels/${channelId}/permissions/${overwriteId}`,
    /** INVITE: GET resolves an invite code, POST accepts it. */
    invite: (code: string) => `/invites/${code}`,
    channelMessages: (channelId: string) => `/channels/${channelId}/messages`,
    channelMessage: (channelId: string, messageId: string) =>
        `/channels/${channelId}/messages/${messageId}`,
    channelTyping: (channelId: string) => `/channels/${channelId}/typing`,
    /** CALL (GET: who may be rung), CALL_RING and CALL_STOP_RINGING. */
    /** REGIONS: the voice regions a server's channels can override to. */
    guildRegions: (guildId: string) => `/guilds/${guildId}/regions`,
    channelCall: (channelId: string) => `/channels/${channelId}/call`,
    channelCallRing: (channelId: string) => `/channels/${channelId}/call/ring`,
    channelCallStopRinging: (channelId: string) =>
        `/channels/${channelId}/call/stop-ringing`,
    channelPins: (channelId: string) => `/channels/${channelId}/messages/pins`,
    channelPin: (channelId: string, messageId: string) =>
        `/channels/${channelId}/pins/${messageId}`,
    channelAttachments: (channelId: string) =>
        `/channels/${channelId}/attachments`,
    channelThreads: (channelId: string) => `/channels/${channelId}/threads`,
    channelThreadsSearch: (channelId: string) =>
        `/channels/${channelId}/threads/search`,
    messageThreads: (channelId: string, messageId: string) =>
        `/channels/${channelId}/messages/${messageId}/threads`,
    /** MESSAGE_INTERACTION_DATA: the command and options an interaction's response answered. */
    messageInteractionData: (channelId: string, messageId: string) =>
        `/channels/${channelId}/messages/${messageId}/interaction-data`,
    messageAck: (channelId: string, messageId: string) =>
        `/channels/${channelId}/messages/${messageId}/ack`,
    bulkAck: '/read-states/ack-bulk',
    messageCrosspost: (channelId: string, messageId: string) =>
        `/channels/${channelId}/messages/${messageId}/crosspost`,
    messageReactions: (channelId: string, messageId: string) =>
        `/channels/${channelId}/messages/${messageId}/reactions`,
    /** `emoji` is `name` or `name:id`, URL-encoded. */
    messageReaction: (channelId: string, messageId: string, emoji: string) =>
        `/channels/${channelId}/messages/${messageId}/reactions/${emoji}`,
    myReaction: (channelId: string, messageId: string, emoji: string) =>
        `/channels/${channelId}/messages/${messageId}/reactions/${emoji}/@me`,
    /** REACTION_WITH_TYPE for the current user: how a reaction of either type is taken back. */
    myReactionOfType: (
        channelId: string,
        messageId: string,
        emoji: string,
        type: number,
    ) =>
        `/channels/${channelId}/messages/${messageId}/reactions/${emoji}/${type}/@me`,
    /** POLL_ANSWERS: PUT the user's `answer_ids`, an empty list removes the vote. */
    pollAnswers: (channelId: string, messageId: string) =>
        `/channels/${channelId}/polls/${messageId}/answers/@me`,
    /** POLL_EXPIRE: ends a poll early. */
    pollExpire: (channelId: string, messageId: string) =>
        `/channels/${channelId}/polls/${messageId}/expire`,
    /** POLL_ANSWER_VOTERS: the users who voted for one answer. */
    pollAnswerVoters: (
        channelId: string,
        messageId: string,
        answerId: number,
    ) => `/channels/${channelId}/polls/${messageId}/answers/${answerId}`,
    /** INTERACTIONS: runs a slash command or a message component. */
    interactions: '/interactions',
    attachment: (uploadFilename: string) => `/attachments/${uploadFilename}`,
    /** ATTACHMENTS_REFRESH_URLS: re-signs expired attachment URLs. */
    attachmentsRefreshUrls: '/attachments/refresh-urls',
    sticker: (stickerId: string) => `/stickers/${stickerId}`,
    roleMemberIds: (guildId: string, roleId: string) =>
        `/guilds/${guildId}/roles/${roleId}/member-ids`,
    /** GUILD_ROLE_MEMBER_COUNTS: each role's member count, by role id. */
    roleMemberCounts: (guildId: string) =>
        `/guilds/${guildId}/roles/member-counts`,
    guildOnboarding: (guildId: string) => `/guilds/${guildId}/onboarding`,
    guildOnboardingResponses: (guildId: string) =>
        `/guilds/${guildId}/onboarding-responses`,
    /** GUILD_MEMBER_VERIFICATION: the membership screening form. */
    guildMemberVerification: (guildId: string) =>
        `/guilds/${guildId}/member-verification`,
    /** GUILD_MEMBER_REQUEST_TO_JOIN: PUT sends the form's answers. */
    guildJoinRequest: (guildId: string) => `/guilds/${guildId}/requests/@me`,
    /** USER: a user by id. */
    user: (userId: string) => `/users/${userId}`,
    /** USER_PROFILE. */
    userProfile: (userId: string) => `/users/${userId}/profile`,
    /** APPLICATIONS_PUBLIC: public details of applications, by `application_ids`. */
    applicationsPublic: '/applications/public',
    /** FRIEND_INVITES: POST creates a friend invite. */
    friendInvites: '/users/@me/invites',
    /** USER_RELATIONSHIPS: POST sends a request by username, DELETE clears the ones of a type. */
    userRelationships: '/users/@me/relationships',
    /** USER_RELATIONSHIP: PUT with a type adds or blocks, DELETE removes or unblocks. */
    userRelationship: (userId: string) => `/users/@me/relationships/${userId}`,
    /** IGNORE_USER: PUT ignores, DELETE stops ignoring. */
    ignoreUser: (userId: string) => `/users/@me/relationships/${userId}/ignore`,
    /** NOTE: the current user's private note about a user. */
    userNote: (userId: string) => `/users/@me/notes/${userId}`,
    guildMember: (guildId: string, userId: string) =>
        `/guilds/${guildId}/members/${userId}`,
    guildBan: (guildId: string, userId: string) =>
        `/guilds/${guildId}/bans/${userId}`,
    /** GUILD_MEMBER_SEARCH: POST searches members by filters (the members page). */
    guildMembersSearch: (guildId: string) =>
        `/guilds/${guildId}/members-search`,
    /** GUILD_BULK_BAN: POST bans many users at once. */
    guildBulkBan: (guildId: string) => `/guilds/${guildId}/bulk-ban`,
    /** GUILD_PRUNE: GET counts, POST kicks the inactive members. */
    guildPrune: (guildId: string) => `/guilds/${guildId}/prune`,
    /** GUILD_MEMBER_ROLE: PUT gives, DELETE takes a role from a member. */
    guildMemberRole: (guildId: string, userId: string, roleId: string) =>
        `/guilds/${guildId}/members/${userId}/roles/${roleId}`,
    /** GUILD: PATCH edits a server's settings. */
    guild: (guildId: string) => `/guilds/${guildId}`,
    /** GUILD_DELETE: POST deletes a server. */
    guildDelete: (guildId: string) => `/guilds/${guildId}/delete`,
    /** GUILD_VANITY_URL: GET reads, PATCH changes the custom invite link. */
    guildVanityUrl: (guildId: string) => `/guilds/${guildId}/vanity-url`,
    /** GUILD_BANS: lists bans, by `limit` and `after`. */
    guildBans: (guildId: string) => `/guilds/${guildId}/bans`,
    /** GUILD_BANS_SEARCH: bans by name or user ids. */
    guildBansSearch: (guildId: string) => `/guilds/${guildId}/bans/search`,
    /** GUILD_ROLES: POST creates a role, PATCH moves several. */
    guildRoles: (guildId: string) => `/guilds/${guildId}/roles`,
    /** GUILD_ROLE: PATCH edits, DELETE removes a role. */
    guildRole: (guildId: string, roleId: string) =>
        `/guilds/${guildId}/roles/${roleId}`,
    /** GUILD_ROLE_MEMBERS: PATCH adds members to a role. */
    guildRoleMembers: (guildId: string, roleId: string) =>
        `/guilds/${guildId}/roles/${roleId}/members`,
    /** GUILD_EMOJIS: GET lists (with creators), POST uploads. */
    guildEmojis: (guildId: string) => `/guilds/${guildId}/emojis`,
    /** GUILD_EMOJI: PATCH renames, DELETE removes. */
    guildEmoji: (guildId: string, emojiId: string) =>
        `/guilds/${guildId}/emojis/${emojiId}`,
    /** GUILD_STICKER_PACKS: GET lists, POST uploads (multipart). */
    guildStickers: (guildId: string) => `/guilds/${guildId}/stickers`,
    /** GUILD_STICKER: PATCH edits, DELETE removes. */
    guildSticker: (guildId: string, stickerId: string) =>
        `/guilds/${guildId}/stickers/${stickerId}`,
    /** GUILD_INSTANT_INVITES: the server's invites. DELETE `invite` revokes one. */
    guildInvites: (guildId: string) => `/guilds/${guildId}/invites`,
    /** GUILD_AUDIT_LOG: by `limit`, `before`, `user_id` and `action_type`. */
    guildAuditLogs: (guildId: string) => `/guilds/${guildId}/audit-logs`,
    /** GUILD_TEMPLATES: GET lists, POST creates the server's template. */
    guildTemplates: (guildId: string) => `/guilds/${guildId}/templates`,
    /** GUILD_TEMPLATE: PUT syncs, PATCH edits, DELETE removes. */
    guildTemplate: (guildId: string, code: string) =>
        `/guilds/${guildId}/templates/${code}`,
    /** GUILD_ANALYTICS_ENGAGEMENT_OVERVIEW. */
    guildAnalyticsEngagement: (guildId: string) =>
        `/guilds/${guildId}/analytics/engagement/overview`,
    /** GUILD_ANALYTICS_GROWTH_ACTIVATION_OVERVIEW. */
    guildAnalyticsGrowth: (guildId: string) =>
        `/guilds/${guildId}/analytics/growth-activation/overview`,
    /** GUILD_ANALYTICS_GROWTH_ACTIVATION_RETENTION. */
    guildAnalyticsRetention: (guildId: string) =>
        `/guilds/${guildId}/analytics/growth-activation/retention`,
    /** GUILD_PROFILE: the server's public profile. */
    guildProfile: (guildId: string) => `/guilds/${guildId}/profile`,
    /** GUILD_PROFILE_VISIBILITY: who can see the server's profile. */
    guildProfileVisibility: (guildId: string) =>
        `/guilds/${guildId}/profile/visibility`,
    /** STREAM_PREVIEW: the signed URL of a Go Live stream's thumbnail. */
    streamPreview: (streamKey: string) => `/streams/${streamKey}/preview`,
} as const
