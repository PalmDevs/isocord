import { IconButton } from '../../../design/components/buttons/IconButton'
import { ContextMenu } from '../../../design/components/overlays/ContextMenu'
import { t } from '../../../i18n'
import type { ContextMenuItemDef } from '../../../design/components/overlays/ContextMenu'

/** An expression row's overflow button, its menu opening from the button itself. */
export function MoreMenuButton({
    title,
    items,
}: {
    title: string
    items: ContextMenuItemDef[]
}) {
    return (
        <ContextMenu triggerOnLongPress={false} title={title} items={items}>
            {({ open }) => (
                <IconButton
                    icon="MoreHorizontalIcon"
                    variant="icon-only"
                    size="sm"
                    accessibilityLabel={t(
                        'serverSettings.expression.moreOptions',
                    )}
                    onPress={open}
                />
            )}
        </ContextMenu>
    )
}
