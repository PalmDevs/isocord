import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { DEFAULT_ROLE_COLOR } from '../../../core/discord/roles'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Text } from '../../../design/components/Text'
import { TableRowInner } from '../../../design/components/table/TableRow'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { hexColor } from '../../chat/color'
import { ROLE_ROW_HEIGHT } from './rolesDragState'
import type { Role } from '../../../stores/guilds'

const ICON_SIZE = 32

/** A role's colour as `#rrggbb`: the grey of a role without one. */
export const roleColor = (role: Role) =>
    hexColor(role.colors?.primary_color || role.color || DEFAULT_ROLE_COLOR)

/** GuildSettingsRoleItem's icon: the role's shield in its colour, or @everyone's group icon. */
export function RoleIcon({
    role,
    everyone = false,
}: {
    role: Role
    everyone?: boolean
}) {
    return everyone ? (
        <View style={styles.everyone}>
            <Icon name="GroupIcon" size="sm" color="INTERACTIVE_TEXT_DEFAULT" />
        </View>
    ) : (
        <View style={styles.shield(roleColor(role))}>
            <Icon name="ShieldUserIcon" color="WHITE" />
        </View>
    )
}

/**
 * GuildSettingsRoleItem: the role's shield in its colour (@everyone's group icon), its name with a lock when the
 * user can't edit it, and its member count. A role that can be moved shows its drag handle. `start` and `end`
 * round the ends of the group.
 */
export function RoleRow({
    role,
    everyone = false,
    count,
    movable,
    start = true,
    end = true,
    onPress,
}: {
    role: Role
    everyone?: boolean
    count?: number
    movable: boolean
    start?: boolean
    end?: boolean
    /** Left out for a role the user may not edit. */
    onPress?: () => void
}) {
    const body = (
        <TableRowInner
            height={ROLE_ROW_HEIGHT}
            icon={<RoleIcon role={role} everyone={everyone} />}
            label={
                <View style={styles.label}>
                    <Text
                        variant="text-md/semibold"
                        color="INTERACTIVE_TEXT_ACTIVE"
                        lineClamp={1}
                    >
                        {role.name}
                    </Text>
                    {!onPress && (
                        <Icon name="LockIcon" size="xxs" color="ICON_SUBTLE" />
                    )}
                </View>
            }
            subLabel={
                everyone
                    ? t('serverSettings.roles.everyoneDescription')
                    : count !== undefined &&
                      t(
                          count === 1
                              ? 'serverSettings.roles.members.one'
                              : 'serverSettings.roles.members.other',
                          { count },
                      )
            }
            trailing={
                movable && (
                    <Icon name="DragIcon" color="INTERACTIVE_ICON_DEFAULT" />
                )
            }
            arrow={!movable && onPress !== undefined}
        />
    )
    const card = styles.card(start, end)
    return (
        <View style={styles.slot}>
            {onPress ? (
                <RipplePressable
                    accessibilityRole="button"
                    onPress={onPress}
                    style={card}
                >
                    {body}
                </RipplePressable>
            ) : (
                <View style={card}>{body}</View>
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => {
    const radius = theme.modules.mobile.TABLE_ROW_BORDER_RADIUS
    return {
        slot: { paddingHorizontal: theme.space.PX_16 },
        card: (start: boolean, end: boolean) => ({
            backgroundColor: theme.colors.CARD_MUTED_BG,
            borderTopLeftRadius: start ? radius : 0,
            borderTopRightRadius: start ? radius : 0,
            borderBottomLeftRadius: end ? radius : 0,
            borderBottomRightRadius: end ? radius : 0,
            overflow: 'hidden',
        }),
        shield: (color: string) => ({
            width: ICON_SIZE,
            height: ICON_SIZE,
            borderRadius: theme.radii.round,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: color,
        }),
        everyone: {
            width: ICON_SIZE,
            height: ICON_SIZE,
            borderRadius: theme.radii.round,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: theme.colors.BACKGROUND_BASE_LOWEST,
        },
        label: {
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.space.PX_4,
        },
    }
})
