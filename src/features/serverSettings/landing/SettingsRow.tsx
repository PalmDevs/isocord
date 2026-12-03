import { useNavigation } from '@react-navigation/native'
import {
    TableRow,
    TableRowIcon,
} from '../../../design/components/table/TableRow'
import { showUnavailable } from '../unavailable'
import type { IconName } from '../../../design/icons/Icon'
import type { ServerSettingsRoute, ServerSettingsRouteParams } from '../routes'

/**
 * A landing row (GuildSettingsModalLanding's TableRow with an arrow): opens its page, or the unavailable toast
 * for a page the app doesn't have yet.
 */
export function SettingsRow({
    guildId,
    icon,
    label,
    route,
}: {
    guildId: string
    icon: IconName
    label: string
    /** Left out for a page the app doesn't have yet. */
    route?: ServerSettingsRoute
}) {
    const navigation = useNavigation()
    const open = () => {
        if (!route) return showUnavailable()
        const params: ServerSettingsRouteParams = { guildId }
        navigation.navigate(route, params)
    }
    return (
        <TableRow
            icon={<TableRowIcon name={icon} />}
            label={label}
            arrow
            onPress={open}
        />
    )
}
