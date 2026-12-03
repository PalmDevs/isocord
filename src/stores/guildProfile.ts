import { Endpoint } from '../core/api/paths'
import type { Session } from '../core/session'

/** GuildProfileActionCreators.getGuildProfile: the visibility of the server's profile. */
export async function fetchGuildProfileVisibility(
    session: Session,
    guildId: string,
): Promise<number> {
    const profile = await session.rest.get<{ visibility: number }>(
        Endpoint.guildProfile(guildId),
    )
    return profile.visibility
}

/** GuildProfileActionCreators.setGuildProfileVisibility. */
export const setGuildProfileVisibility = (
    session: Session,
    guildId: string,
    visibility: number,
) =>
    session.rest.put(Endpoint.guildProfileVisibility(guildId), {
        body: { visibility },
    })
