import { StyleSheet } from 'react-native-unistyles'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { TableRow } from '../../../design/components/table/TableRow'
import { Icon } from '../../../design/icons/Icon'
import { t } from '../../../i18n'
import { MemberRow } from '../../search/members/MemberRow'
import { RoleIcon } from '../../serverSettings/roles/RoleRow'
import { DISABLED_OPACITY } from './OverrideToggle'
import type { Role } from '../../../stores/guilds'

/** ChannelOverwritesItem's RemoveIcon: a cross, faded and inert where the row can't be removed. */
function RemoveButton({
    disabled,
    onPress,
}: {
    disabled: boolean
    onPress: () => void
}) {
    return (
        <RipplePressable
            borderless
            accessibilityRole="button"
            accessibilityLabel={t('common.remove')}
            accessibilityState={{ disabled }}
            disabled={disabled}
            hitSlop={8}
            onPress={onPress}
            style={disabled && styles.disabled}
        >
            <Icon name="CircleXIcon" color="INTERACTIVE_ICON_DEFAULT" />
        </RipplePressable>
    )
}

/** ChannelOverwritesItem for a role: its shield, name and kind, and a remove button unless it is an administrator. */
export function AccessRoleRow({
    role,
    admin,
    onRemove,
}: {
    role: Role
    admin: boolean
    /** Absent without Manage Roles: no remove button (ChannelOverwritesItem's showRemove). */
    onRemove?: () => void
}) {
    return (
        <TableRow
            icon={<RoleIcon role={role} />}
            label={role.name ?? ''}
            subLabel={t(
                admin
                    ? 'channelPermissions.rowAdministrator'
                    : 'channelPermissions.rowRole',
            )}
            trailing={
                onRemove && <RemoveButton disabled={admin} onPress={onRemove} />
            }
        />
    )
}

/** ChannelOverwritesItem for a member: the member row, its kind, and a remove button unless it is the owner. */
export function AccessMemberRow({
    userId,
    guildId,
    ownerId,
    onRemove,
}: {
    userId: string
    guildId: string
    ownerId: string
    /** Absent without Manage Roles: no remove button. */
    onRemove?: () => void
}) {
    const owner = userId === ownerId
    return (
        <MemberRow
            userId={userId}
            guildId={guildId}
            ownerId={ownerId}
            subLabel={t(
                owner
                    ? 'channelPermissions.rowOwner'
                    : 'channelPermissions.rowMember',
            )}
            trailing={
                onRemove && <RemoveButton disabled={owner} onPress={onRemove} />
            }
        />
    )
}

const styles = StyleSheet.create({ disabled: { opacity: DISABLED_OPACITY } })
