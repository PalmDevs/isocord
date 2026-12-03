/** The boost level that unlocks a perk (GuildBoostingUtils' tier features, docs.discord.food Guild Features). */
export const BoostLevel = {
    INVITE_SPLASH: 1,
    BANNER: 2,
    VANITY_URL: 3,
} as const

/** AppliedGuildBoostsRequiredForBoostedGuildTier: the boosts each boost level needs. */
export const BOOSTS_FOR_TIER = [0, 2, 7, 14] as const

/** The banner and invite background are 16:9 images. */
export const GUILD_IMAGE_ASPECT: [number, number] = [16, 9]

/** Longest vanity invite code (docs.discord.food, Modify Guild Vanity URL). */
export const MAX_VANITY_CODE_LENGTH = 25

/** Longest server template title and description (docs.discord.food, Create Guild Template). */
export const MAX_TEMPLATE_NAME_LENGTH = 100
export const MAX_TEMPLATE_DESCRIPTION_LENGTH = 120

/** Constants Endpoints/RelativeMarketingURLs `GUILD_TEMPLATE_URL`: where a template is shared. */
export const guildTemplateUrl = (code: string) => `https://discord.new/${code}`

/** RelativeMarketingURLs.DEVELOPER_PORTAL_GUILD_ANALYTICS: the web Server Insights. */
export const guildInsightsUrl = (guildId: string) =>
    `https://discord.com/developers/servers/${guildId}`

/** GuildSettingsAnalyticsActionCreators' query: weekly intervals over the last six weeks. */
export const ANALYTICS_INTERVAL_WEEKLY = 2
export const ANALYTICS_RANGE_DAYS = 42

/** The metrics of an analytics interval (GuildSettingsAnalyticsStore's keys). */
export const AnalyticsMetric = {
    VISITORS: 'visitors',
    COMMUNICATORS: 'communicators',
    NEW_MEMBERS: 'new_members',
    PCT_RETAINED: 'pct_retained',
} as const
