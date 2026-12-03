import { Endpoint } from '../core/api/paths'
import type { Session } from '../core/session'

/** A server template (docs.discord.food, Guild Template). */
export interface GuildTemplate {
    code: string
    name: string
    description: string | null
    usage_count: number
    /** Set when the server changed since the last sync. */
    is_dirty: boolean | null
}

export interface GuildTemplateEdit {
    name: string
    description: string | null
}

/** GuildTemplateActionCreators.loadTemplatesForGuild: the server's template. A server has at most one. */
export async function fetchGuildTemplate(
    session: Session,
    guildId: string,
): Promise<GuildTemplate | undefined> {
    const templates = await session.rest.get<GuildTemplate[]>(
        Endpoint.guildTemplates(guildId),
    )
    return templates[0]
}

/** GuildTemplateActionCreators.createGuildTemplate. */
export const createGuildTemplate = (
    session: Session,
    guildId: string,
    edit: GuildTemplateEdit,
) =>
    session.rest.post<GuildTemplate>(Endpoint.guildTemplates(guildId), {
        body: edit,
    })

/** GuildTemplateActionCreators.updateGuildTemplate. */
export const updateGuildTemplate = (
    session: Session,
    guildId: string,
    code: string,
    edit: GuildTemplateEdit,
) =>
    session.rest.patch<GuildTemplate>(Endpoint.guildTemplate(guildId, code), {
        body: edit,
    })

/** GuildTemplateActionCreators.syncGuildTemplate: copies the server's current setup into the template. */
export const syncGuildTemplate = (
    session: Session,
    guildId: string,
    code: string,
) => session.rest.put<GuildTemplate>(Endpoint.guildTemplate(guildId, code))

/** GuildTemplateActionCreators.deleteGuildTemplate. */
export const deleteGuildTemplate = (
    session: Session,
    guildId: string,
    code: string,
) => session.rest.delete(Endpoint.guildTemplate(guildId, code))
