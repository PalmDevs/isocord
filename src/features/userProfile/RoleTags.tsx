import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Emoji } from '../../design/components/Emoji'
import { TagGroup } from '../../design/components/TagGroup'
import { roleIcon } from '../chat/author'
import { hexColor } from '../chat/color'
import type { Role } from '../../stores/guilds'

const ROLE_DOT_SIZE = 12
/** RoleIcon after the role's name. */
const ROLE_ICON_SIZE = 16

/**
 * UserProfileRolesCard's tags: each role with a dot in its colour and its icon after the name. With `onToggle`
 * the tags are toggles, which the role pickers of server settings use.
 */
export function RoleTags({
    roles,
    label,
    selectedIds,
    disabledIds,
    onToggle,
}: {
    roles: Role[]
    label: string
    selectedIds?: readonly string[]
    disabledIds?: readonly string[]
    onToggle?: (roleId: string) => void
}) {
    const items = roles.flatMap(role => {
        if (!role.name) return []
        const icon = roleIcon(role)
        return [
            {
                id: role.id,
                label: role.name,
                icon: <View style={styles.dot(role.color)} />,
                trailing: icon && (
                    <Emoji
                        source={icon.url}
                        accessibilityLabel={icon.emoji}
                        style={styles.icon}
                    />
                ),
            },
        ]
    })
    return (
        <TagGroup
            size="sm"
            label={label}
            items={items}
            selectedIds={selectedIds}
            disabledIds={disabledIds}
            onToggle={onToggle}
        />
    )
}

const styles = StyleSheet.create(theme => ({
    dot: (color: number | undefined) => ({
        width: ROLE_DOT_SIZE,
        height: ROLE_DOT_SIZE,
        borderRadius: ROLE_DOT_SIZE / 2,
        backgroundColor: color ? hexColor(color) : theme.colors.TEXT_MUTED,
    }),
    icon: { width: ROLE_ICON_SIZE, height: ROLE_ICON_SIZE },
}))
