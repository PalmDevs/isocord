import type { GuildIncidents } from '../../../stores/guilds'

/** GuildAntiRaidUtils.hasInvitesDisabled and hasDMsDisabled: a pause whose end is still ahead. */
export const isPaused = (until: string | null | undefined): boolean =>
    until != null && Date.parse(until) > Date.now()

/** GuildAntiRaidUtils.isUnderLockdown: invites or DMs are paused. */
export const isUnderLockdown = (incidents: GuildIncidents | null | undefined) =>
    isPaused(incidents?.invites_disabled_until) ||
    isPaused(incidents?.dms_disabled_until)
