import { restoreLurkedGuilds } from '../../stores/guildActions'
import { InviteScreen } from './InviteScreen'
import type { Feature } from '../../core/feature'

export const inviteFeature: Feature = {
    name: 'invite',
    screens: { invite: InviteScreen },
    // After the guilds store's own READY handlers, which keep the lurked servers.
    setup: session => {
        const { dispatch } = session.gateway
        const offStart = dispatch.on('ISOCORD_READY_START', ready =>
            restoreLurkedGuilds(session, ready.guild_ids ?? []),
        )
        const offReady = dispatch.on('READY', ready =>
            restoreLurkedGuilds(
                session,
                ready.guilds?.map(guild => guild.id) ?? [],
            ),
        )
        return () => {
            offStart()
            offReady()
        }
    },
}
