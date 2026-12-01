import { StackActions } from '@react-navigation/native'
import { selectGuild } from './store'
import type { NavigationProp, ParamListBase } from '@react-navigation/native'
import type { Session } from '../../core/session'

/** Closes the screens over the main tabs, and shows a server in the Servers tab. */
export function showServer(
    session: Session,
    navigation: Pick<NavigationProp<ParamListBase>, 'dispatch'>,
    guildId: string,
): void {
    selectGuild(session, guildId)
    navigation.dispatch(StackActions.popTo('main', { screen: 'servers' }))
}
