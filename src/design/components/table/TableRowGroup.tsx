import { Children, Fragment } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { Text } from '../Text'
import { TableRowDivider } from './TableRowDivider'
import { TableRowGroupContext } from './tableRowGroupContext'
import type { ReactElement, ReactNode } from 'react'
import type { StyleProp, TextStyle } from 'react-native'
import type { TextVariant } from '../../tokens'

/**
 * TableRowGroupTitle: the group's heading. Ours takes a leading `icon` too, such as an application's, which the
 * reference's lacks.
 */
export function TableRowGroupTitle({
    title,
    icon,
    lineClamp,
    style,
}: {
    title: ReactNode
    icon?: ReactNode
    lineClamp?: number
    style?: StyleProp<TextStyle>
}) {
    const text = (
        <Text
            accessibilityRole="header"
            variant="body-md/medium"
            color="TEXT_SUBTLE"
            lineClamp={lineClamp}
            style={[styles.title, icon != null && styles.iconTitle, style]}
        >
            {title}
        </Text>
    )
    if (icon == null) return text
    return (
        <View style={styles.titleRow}>
            {icon}
            {text}
        </View>
    )
}

export interface TableRowGroupProps {
    title?: ReactNode
    /** Drawn before the title, such as an application's icon. */
    titleIcon?: ReactNode
    description?: ReactNode
    helperText?: ReactNode
    /** Inset the dividers past the leading icon slot. */
    hasIcons?: boolean
    /** Square off the bottom corners, for a trailing-text strip attached underneath. */
    hasTrailingText?: boolean
    accessibilityRole?: 'none' | 'list' | 'radiogroup'
    accessibilityLabel?: string
    children?: ReactNode
}

/** TableRowGroup: a rounded container that stacks TableRows with dividers, with an optional title above and helper text below. */
export function TableRowGroup({
    title,
    titleIcon,
    description,
    helperText,
    hasIcons = false,
    hasTrailingText = false,
    accessibilityRole = 'none',
    accessibilityLabel,
    children,
}: TableRowGroupProps) {
    const { theme } = useUnistyles()
    // toArray drops null/false children, so a conditionally-rendered row never leaves a stray divider.
    const rows = Children.toArray(children).map((child, index) => (
        // toArray gives every element a stable key.
        <Fragment key={(child as ReactElement).key}>
            {index > 0 && <TableRowDivider adjustSpacingForIcon={hasIcons} />}
            {child}
        </Fragment>
    ))

    return (
        <TableRowGroupContext.Provider value>
            <View style={styles.container}>
                {title != null && (
                    <TableRowGroupTitle title={title} icon={titleIcon} />
                )}
                {description != null && (
                    <Text
                        variant="body-sm/normal"
                        color="TEXT_SUBTLE"
                        style={styles.description}
                    >
                        {description}
                    </Text>
                )}
                <View
                    accessibilityRole={accessibilityRole}
                    accessibilityLabel={accessibilityLabel}
                    style={[
                        styles.content,
                        hasTrailingText && styles.contentWithTrailingText,
                    ]}
                >
                    {rows}
                </View>
                {helperText != null && (
                    <Text
                        variant={
                            theme.modules.mobile
                                .TABLE_ROW_GROUP_HELPER_TEXT_STYLE as TextVariant
                        }
                        color="TEXT_MUTED"
                        style={styles.helperText}
                    >
                        {helperText}
                    </Text>
                )}
            </View>
        </TableRowGroupContext.Provider>
    )
}

const styles = StyleSheet.create(theme => ({
    container: { flexShrink: 0 },
    content: {
        borderRadius: theme.modules.mobile.TABLE_ROW_BORDER_RADIUS,
        overflow: 'hidden',
        flexGrow: 1,
        flexShrink: 0,
        padding: 0,
    },
    contentWithTrailingText: {
        borderBottomLeftRadius: theme.radii.none,
        borderBottomRightRadius: theme.radii.none,
    },
    title: { marginBottom: theme.space.PX_8 },
    // In a row with its icon, which then takes the margin.
    iconTitle: { marginBottom: 0, flexShrink: 1 },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        marginBottom: theme.space.PX_8,
    },
    description: { marginBottom: theme.space.PX_8 },
    helperText: { marginTop: theme.space.PX_8 },
}))
