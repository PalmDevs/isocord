import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { BOOSTS_FOR_TIER } from '../../../core/discord/guildCommunity'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { Text } from '../../../design/components/Text'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { useNameOf } from '../../names/names'
import { MoreMenuButton } from './MoreMenuButton'
import { StickerSlot } from './StickerSlot'
import type { ContextMenuItemDef } from '../../../design/components/overlays/ContextMenu'
import type { IconName } from '../../../design/icons/Icon'
import type { MessageKey } from '../../../i18n'
import type { StickerWithUser } from '../../../stores/expressionAdmin'

const AVATAR_SIZE = 20

/** The title and icon of each boost level's group. */
const TIERS: { title: MessageKey; icon?: IconName }[] = [
    { title: 'serverSettings.expression.freeSlots' },
    { title: 'chat.system.boostLevel.1', icon: 'BoostGemOutlineIcon' },
    { title: 'chat.system.boostLevel.2', icon: 'BoostGemIcon' },
    { title: 'chat.system.boostLevel.3', icon: 'BoostTier3Icon' },
]

/**
 * A boost level's group: its slots left, or the boosts it needs while locked, then the stickers in its slots.
 * When `canEdit`, a tap opens a sticker's edit alert, and its overflow button opens Edit and Delete.
 */
export function StickerTierGroup({
    tier,
    unlocked,
    slots,
    stickers,
    canEdit,
    onPress,
    menuItems,
}: {
    tier: number
    unlocked: boolean
    slots: number
    stickers: StickerWithUser[]
    canEdit: (sticker: StickerWithUser) => boolean
    /** Opens the sticker's edit alert. */
    onPress: (sticker: StickerWithUser) => void
    /** Edit and Delete, for the stickers the user may change. */
    menuItems: (sticker: StickerWithUser) => ContextMenuItemDef[]
}) {
    const entry = TIERS[tier]
    if (!entry) return null
    const { title, icon } = entry
    return (
        <TableRowGroup hasIcons>
            <TableRow
                icon={
                    icon && (
                        <Icon
                            name={icon}
                            color={
                                unlocked
                                    ? 'PREMIUM_NITRO_PINK_TEXT'
                                    : 'ICON_MUTED'
                            }
                        />
                    )
                }
                label={t(title)}
                subLabel={
                    unlocked
                        ? t('serverSettings.expression.stickerSlots', {
                              numAvailable: slots - stickers.length,
                              numTotal: slots,
                          })
                        : // Every locked level needs more than one boost.
                          t('guildActions.boosts.other', {
                              count: BOOSTS_FOR_TIER[tier] ?? 0,
                          })
                }
                trailing={
                    !unlocked && <Icon name="LockIcon" color="ICON_MUTED" />
                }
            />
            {stickers.map(sticker => (
                <TableRow
                    key={sticker.id}
                    icon={<StickerSlot sticker={sticker} />}
                    label={<StickerLabel sticker={sticker} />}
                    trailing={
                        canEdit(sticker) && (
                            <MoreMenuButton
                                title={sticker.name}
                                items={menuItems(sticker)}
                            />
                        )
                    }
                    onPress={
                        canEdit(sticker) ? () => onPress(sticker) : undefined
                    }
                />
            ))}
        </TableRowGroup>
    )
}

/** The sticker's name over its uploader. */
function StickerLabel({ sticker }: { sticker: StickerWithUser }) {
    const nameOf = useNameOf(sticker.guild_id)
    return (
        <View style={styles.label}>
            <Text variant="heading-xs/semibold" color="TEXT_STRONG">
                {sticker.name}
            </Text>
            {sticker.user && (
                <View style={styles.user}>
                    <Avatar user={sticker.user} size={AVATAR_SIZE} />
                    <Text variant="body-sm/medium" color="TEXT_SUBTLE">
                        {nameOf(sticker.user)}
                    </Text>
                </View>
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    label: { gap: theme.space.PX_8 },
    user: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
}))
