import { logger } from '../../../../core/log'
import { t } from '../../../../i18n'
import {
    addMemberRole,
    bulkBan,
    removeMemberRole,
} from '../../../../stores/memberSearch'
import { kickMember, timeoutMember } from '../../../../stores/moderation'
import { showToast } from '../../../toasts'
import type { Session } from '../../../../core/session'

const log = logger('ServerSettings')

/** GuildMemberSafetyBulkActions: the most members picked at once. */
export const SELECTION_LIMIT = 100

const TOAST_KEY = 'server-settings-bulk'

/** Runs `action` for each member in turn, so the REST client paces them. Returns the ids it failed for. */
async function eachMember(
    userIds: string[],
    action: (userId: string) => Promise<unknown>,
): Promise<string[]> {
    const failed: string[] = []
    for (const userId of userIds) {
        try {
            await action(userId)
        } catch (error) {
            log.warn('A bulk member action failed', error)
            failed.push(userId)
        }
    }
    return failed
}

/** Tells how a bulk action went. Returns the ids it succeeded for. */
function report(userIds: string[], failed: string[]): Set<string> {
    const missed = new Set(failed)
    showToast({
        key: TOAST_KEY,
        variant: failed.length ? 'critical' : undefined,
        content: failed.length
            ? t('serverSettings.members.bulkFailed', { count: failed.length })
            : t('serverSettings.members.bulkDone', { count: userIds.length }),
    })
    return new Set(userIds.filter(id => !missed.has(id)))
}

/** Kicks the members one by one (there is no bulk kick). */
export const kickAll = async (
    session: Session,
    guildId: string,
    userIds: string[],
) =>
    report(
        userIds,
        await eachMember(userIds, id => kickMember(session, guildId, id)),
    )

/** BulkBanStore: bans them in one request, keeping their messages. */
export async function banAll(
    session: Session,
    guildId: string,
    userIds: string[],
) {
    try {
        return report(userIds, await bulkBan(session, guildId, userIds, 0))
    } catch (error) {
        log.warn('Could not ban the members', error)
        return report(userIds, userIds)
    }
}

/** Times the members out for `ms`. */
export const timeoutAll = async (
    session: Session,
    guildId: string,
    userIds: string[],
    ms: number,
) => {
    const until = new Date(Date.now() + ms).toISOString()
    return report(
        userIds,
        await eachMember(userIds, id =>
            timeoutMember(session, guildId, id, until),
        ),
    )
}

/** Gives every member `roleId`, or takes it from them. */
export const setRoleAll = async (
    session: Session,
    guildId: string,
    userIds: string[],
    roleId: string,
    give: boolean,
) => {
    const change = give ? addMemberRole : removeMemberRole
    return report(
        userIds,
        await eachMember(userIds, id => change(session, guildId, id, roleId)),
    )
}
