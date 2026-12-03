import { Endpoint } from '../../../core/api/paths'
import type { Session } from '../../../core/session'

/** Changes a member's nickname and roles (PATCH guildMember). GUILD_MEMBER_UPDATE brings the result to the store. */
export const editMember = (
    session: Session,
    guildId: string,
    userId: string,
    edit: { nick?: string | null; roles?: string[] },
): Promise<void> =>
    session.rest.patch(Endpoint.guildMember(guildId, userId), { body: edit })
