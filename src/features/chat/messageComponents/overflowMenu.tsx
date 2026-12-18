import { Image } from 'expo-image'
import { StyleSheet } from 'react-native-unistyles'
import {
    ComponentType,
    MenuActionItemStyle,
} from '../../../core/discord/components'
import { showContextMenu } from '../../../design/components/overlays/ContextMenu'
import { Icon } from '../../../design/icons/Icon'
import { childPath } from './apiComponent'
import { HTTP_URL } from './componentRow'
import { executeComponentInteraction } from './interactions'
import { emojiOf } from './selectOptions'
import type { Session } from '../../../core/session'
import type { ContextMenuItemDef } from '../../../design/components/overlays/ContextMenu'
import type { AnchorRect } from '../../../design/components/overlays/popoverHooks'
import type { RichMessage } from '../rows/rich'
import type { ApiComponent } from './apiComponent'

/** An item's emoji, as a select option's. */
function ItemEmoji({ emoji }: { emoji: ApiComponent['emoji'] }) {
    const url = emojiOf(emoji).emojiUrl
    return url ? (
        <Image source={url} contentFit="contain" style={styles.emoji} />
    ) : null
}

/**
 * Opens an overflow menu's items by its button (newer than the reference, from Discord's developer docs). Each group
 * is a section under its label. A link item opens its page, the others send their interaction.
 */
export function openOverflowMenu(
    session: Session,
    {
        message,
        menu,
        menuId,
        anchor,
        openUrl,
    }: {
        message: RichMessage
        menu: ApiComponent
        menuId: string
        anchor: AnchorRect
        openUrl: (url: string) => void
    },
): void {
    let index = 0
    const items = (menu.groups ?? []).flatMap(group =>
        group.components.map((item, at): ContextMenuItemDef => {
            const id = childPath(menuId, index++)
            const link = item.style === MenuActionItemStyle.LINK
            return {
                key: id,
                label: item.label ?? '',
                description: item.description ?? undefined,
                disabled: item.disabled,
                heading: at === 0 ? (group.label ?? undefined) : undefined,
                divider: at === group.components.length - 1,
                variant:
                    item.style === MenuActionItemStyle.DANGER
                        ? 'destructive'
                        : 'default',
                leading: item.emoji && <ItemEmoji emoji={item.emoji} />,
                trailingIndicator: link ? (
                    <Icon name="LinkIcon" size="sm" />
                ) : undefined,
                action: link
                    ? () => {
                          if (item.url && HTTP_URL.test(item.url))
                              openUrl(item.url)
                      }
                    : () => {
                          if (item.custom_id)
                              void executeComponentInteraction(session, {
                                  message,
                                  componentId: id,
                                  componentType: ComponentType.MENU_ACTION_ITEM,
                                  customId: item.custom_id,
                              })
                      },
            }
        }),
    )
    showContextMenu(anchor, items)
}

const styles = StyleSheet.create(theme => ({
    emoji: { width: theme.space.PX_20, height: theme.space.PX_20 },
}))
