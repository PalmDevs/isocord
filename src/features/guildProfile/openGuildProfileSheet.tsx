import { openActionSheet } from '../../design/components/sheets/sheetStore'
import { GuildProfileSheet } from './GuildProfileSheet'
import type { ProfileInvite } from './GuildProfileCTA'

/**
 * Opens a server's profile sheet ("GuildProfileActionSheet:" + guildId). With `invite`, its button joins through
 * that invite (GuildProfileCTAContext.INVITE).
 */
export function openGuildProfileSheet(
    guildId: string,
    invite?: ProfileInvite,
): void {
    openActionSheet(
        `guild-profile-${guildId}`,
        <GuildProfileSheet guildId={guildId} invite={invite} />,
    )
}
