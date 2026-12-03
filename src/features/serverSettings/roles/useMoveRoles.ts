import { useEffect, useState } from 'react'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { t } from '../../../i18n'
import { moveRoles } from '../../../stores/roleActions'
import { showToast } from '../../toasts'
import { hasLanded, positionsAfterMove, sortRoles } from './rolesOrder'
import type { Guild } from '../../../stores/guilds'
import type { RolePosition } from '../../../stores/roleActions'

const log = logger('ServerSettings')

/**
 * Returns the roles in the order to show, and the drop that moves one. Positions sent but not yet back from the
 * gateway are shown meanwhile, as the servers bar does. A failed move goes back to the held order.
 */
export function useMoveRoles(guild: Guild | undefined) {
    const session = useSession()
    const [pending, setPending] = useState<RolePosition[] | null>(null)
    const landed =
        guild !== undefined && pending !== null && hasLanded(guild, pending)
    useEffect(() => {
        if (landed) setPending(null)
    }, [landed])
    const roles = guild ? sortRoles(guild, pending) : []
    const onDrop = (from: number, to: number) => {
        const moves = positionsAfterMove(roles, from, to)
        if (!guild || moves.length === 0) return
        // Over earlier moves still in flight.
        const next = new Map(pending?.map(move => [move.id, move.position]))
        for (const move of moves) next.set(move.id, move.position)
        setPending([...next].map(([id, position]) => ({ id, position })))
        moveRoles(session, guild.id, moves).catch(error => {
            log.warn('Could not move the role', error)
            setPending(null)
            showToast({
                key: 'server-settings-roles-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
        })
    }
    return { roles, onDrop }
}
