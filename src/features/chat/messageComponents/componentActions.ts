import {
    ButtonStyle,
    ComponentType,
    SELECT_COMPONENT_TYPES,
} from '../../../core/discord/components'
import { showAlert } from '../../../design/components/modals/showAlert'
import { t } from '../../../i18n'
import { findMessage, messagesStore } from '../../../stores/messages/messages'
import { findByPath } from './apiComponent'
import { executeComponentInteraction } from './interactions'
import { openOverflowMenu } from './overflowMenu'
import { openMessageSelectSheet } from './SelectSheet'
import type { Session } from '../../../core/session'
import type { ChatLink } from '../links/chatLink'
import type { RichMessage } from '../rows/rich'

type ComponentLink = Extract<ChatLink, { kind: 'component' }>

/**
 * handleTapButtonActionComponent and handleTapSelectActionComponent: a tapped button sends its interaction, a
 * premium one explains it cannot be bought here, and a select opens its sheet. An overflow menu opens by `origin`,
 * its button, and its link items go to `openUrl`.
 */
export function handleComponentLink(
    session: Session,
    channelId: string,
    { messageId, componentId, origin }: ComponentLink,
    openUrl: (url: string) => void,
): void {
    const message: RichMessage | undefined = findMessage(
        session.get(messagesStore).getState(),
        channelId,
        messageId,
    )
    const component = findByPath(message?.components, componentId)
    if (!message || !component) return
    if (component.type === ComponentType.BUTTON) {
        if (component.style === ButtonStyle.PREMIUM)
            showAlert({
                key: 'premium-component',
                title: t('chat.components.premiumTitle'),
                content: t('chat.components.premiumBody'),
                confirmText: t('chat.components.premiumConfirm'),
            })
        else if (component.custom_id)
            void executeComponentInteraction(session, {
                message,
                componentId,
                componentType: component.type,
                customId: component.custom_id,
            })
        return
    }
    if (component.type === ComponentType.OVERFLOW_MENU) {
        if (origin)
            openOverflowMenu(session, {
                message,
                menu: component,
                menuId: componentId,
                anchor: origin,
                openUrl,
            })
        return
    }
    if (SELECT_COMPONENT_TYPES.has(component.type))
        openMessageSelectSheet(session, { message, componentId, component })
}
