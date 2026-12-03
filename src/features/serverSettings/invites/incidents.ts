/** GuildAntiRaidUtils.hasInvitesDisabled and hasDMsDisabled: a pause whose end is still ahead. */
export const isPaused = (until: string | null | undefined): boolean =>
    until != null && Date.parse(until) > Date.now()
