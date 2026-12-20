package me.palmdevs.isocord.chat.rows

import me.palmdevs.isocord.R

/** GuildBadgeImageSource.badgeVariants: the server badge images. JS draws them by name (GuildBadge.tsx). */
internal object GuildBadgeImages {
  /** Staff, verified, and verified and partnered servers. */
  val VERIFIED = R.drawable.guild_badge_verified
  val PARTNERED = R.drawable.guild_badge_partnered
  val COMMUNITY_DARK = R.drawable.guild_badge_community_dark
  val COMMUNITY_LIGHT = R.drawable.guild_badge_community_light
  /** A boosted community server's. */
  val COMMUNITY_PREMIUM = R.drawable.guild_badge_community_premium
  /** ExperimentalWebBadgeIcon's layers: the shape, then the globe drawn over it. */
  val DISCOVERABLE_SHAPE = R.drawable.guild_badge_discoverable_shape
  val DISCOVERABLE_GLOBE = R.drawable.guild_badge_discoverable_globe
}
