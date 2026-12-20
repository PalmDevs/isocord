/** Constants.SUPPORT_DOMAIN: Discord's help center. */
const SUPPORT_URL = 'https://support.discord.com'

/** The help center's locale. The app is English only. */
const HELP_LOCALE = 'en-us'

/** HelpdeskArticles: help center article ids. */
export const HelpdeskArticle = {
    PRIVATE_CHANNEL_INTEGRATIONS: '15104189280151',
    DISABLE_GUILD_COMMUNICATION: '4413305239191',
    ANNOUNCEMENT_CHANNELS: '360032008192',
    CHANNEL_FOLLOWING: '360028384531',
    WEBHOOKS_INTRODUCTION: '228383668',
    STEALTH_REMEDIATION_FEATURE_GUIDE: '28084948873623',
    INVITE_DISABLED: '8458903738647',
    PERMISSIONS_TUTORIAL: '206029707',
    NSFW_AGE_GATING: '115000084051#h_5206f3f2-0ee4-4380-b50a-25319e45bc7c',
} as const

/** Returns a help center article's link (HelpdeskUtils.getArticleURL). */
export const helpArticleUrl = (articleId: string) =>
    `${SUPPORT_URL}/hc/${HELP_LOCALE}/articles/${articleId}`
