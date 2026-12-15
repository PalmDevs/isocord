import { t } from '../../../../i18n'
import { toast } from '../toast'
import { fetchChannelCommands } from './catalog'
import { startCommand } from './commandStore'
import type { Session } from '../../../../core/session'
import type { ComposerApi } from '../state/ComposerContext'

/**
 * A tapped command mention (`</name:id>`): starts the command in the channel's composer. The reference opens the app
 * launcher on it instead. Without a composer on screen, the toast says where it went. Any draft stays for after.
 */
export async function insertCommandMention(
    session: Session,
    channelId: string,
    mention: { id: string; name: string },
    composer: ComposerApi | undefined,
): Promise<void> {
    const commands = await fetchChannelCommands(session, channelId)
    const command = commands.find(
        other => other.id === mention.id && other.name === mention.name,
    )
    if (!command) return toast(t('commands.unavailable'))
    startCommand(session, channelId, command)
    if (composer) composer.closeCustomKeyboard()
    else toast(t('commands.inserted'))
}
