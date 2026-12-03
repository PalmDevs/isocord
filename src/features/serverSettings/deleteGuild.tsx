import { logger } from '../../core/log'
import { showConfirmModal } from '../../design/components/modals/showAlert'
import { t } from '../../i18n'
import { deleteGuild } from '../../stores/guildActions'
import { AlertBody } from '../channelSettings/AlertBody'
import { showToast } from '../toasts'
import type { Session } from '../../core/session'
import type { Guild } from '../../stores/guilds'

const log = logger('ServerSettings')

/**
 * GuildSettingsModalOverview's handleDeleteServer: a Yes/No alert, then deletes the server. The settings
 * screens close themselves once GUILD_DELETE removes it.
 */
export function confirmDeleteGuild(session: Session, guild: Guild): void {
    showConfirmModal({
        key: 'delete-guild',
        title: t('serverSettings.deleteServer'),
        content: (
            <AlertBody
                textKey="serverSettings.deleteServerBody"
                values={{ name: guild.name }}
            />
        ),
        confirmText: t('threadActions.yes'),
        cancelText: t('threadActions.no'),
        onConfirm: async () => {
            try {
                await deleteGuild(session, guild.id)
            } catch (error) {
                log.warn('Could not delete the server', error)
                showToast({
                    key: 'delete-guild-error',
                    variant: 'critical',
                    content: t('serverSettings.saveError'),
                })
            }
        },
    })
}
