import { GuildMemberFlags } from '../../core/discord/guild'
import { isOptInEnabledForGuild } from '../../stores/unreadPolicy'
import type { Guild } from '../../stores/guilds'
import type { SettingsState } from '../../stores/settings/settingsStore'

/** hasNotSetUpChannelOptIn: opt-in is off and the user skipped onboarding, so every channel shows. */
export function hasNotSetUpChannelOptIn(
    state: SettingsState,
    guild: Guild,
): boolean {
    return (
        !isOptInEnabledForGuild(state, guild) &&
        ((guild.myMemberFlags ?? 0) & GuildMemberFlags.COMPLETED_ONBOARDING) ===
            0
    )
}
