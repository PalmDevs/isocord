import { t } from '../../../i18n'
import { deleteEmoji } from '../../../stores/expressionAdmin'
import { runExpressionAction } from './actions'
import type { GuildEmoji } from '../../../core/discord/expressionTypes'
import type { Session } from '../../../core/session'
import type { ContextMenuItemDef } from '../../../design/components/overlays/ContextMenu'

/** EmojiOverflowActionSheet as a menu: Edit renames the emoji in its row, Delete deletes it at once, as the reference does. */
export const emojiMenuItems = (
    session: Session,
    guildId: string,
    emoji: GuildEmoji,
    onEdit: () => void,
): ContextMenuItemDef[] => [
    { label: t('common.edit'), icon: 'PencilIcon', action: onEdit },
    {
        label: t('serverSettings.expression.delete'),
        icon: 'TrashIcon',
        variant: 'destructive',
        action: () => {
            void runExpressionAction(deleteEmoji(session, guildId, emoji.id))
        },
    },
]
