import { useNavigation, useRoute } from '@react-navigation/native'
import { useEffect } from 'react'
import { useSessionStore } from '../../../core/react'
import { guildsStore } from '../../../stores/guilds'
import { useGuildPermissions } from '../../../stores/permissions'
import type { Guild } from '../../../stores/guilds'
import type { ServerSettingsRouteParams } from '../routes'

/**
 * Returns the server of a Server Settings screen's route, while the user has `permission` in it. Leaves the
 * screen when the server is gone (deleted, or left) or the permission is lost.
 */
export function useSettingsGuild(permission?: bigint): Guild | undefined {
    const navigation = useNavigation()
    const { guildId } = useRoute().params as ServerSettingsRouteParams
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const permissions = useGuildPermissions(guildId)
    const allowed =
        guild !== undefined &&
        (permission === undefined || (permissions & permission) !== 0n)
    useEffect(() => {
        if (!allowed) navigation.goBack()
    }, [allowed, navigation])
    return allowed ? guild : undefined
}
