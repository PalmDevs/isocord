import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../../icons/Icon'
import { RipplePressable } from '../buttons/RipplePressable'
import { Text } from '../Text'
import { NAV_BAR_HEIGHT } from './navBarHeight'
import type { ReactNode } from 'react'
import type { SemanticColor } from '../../tokens'

interface NavigatorHeaderProps {
    title?: string
    subtitle?: string
    /** Shown before the subtitle, e.g. a server icon. */
    subtitleIcon?: ReactNode
    /** GenericHeaderTitle's `subtitleColor`, e.g. a warning. */
    subtitleColor?: SemanticColor
    /** Header background token. */
    backgroundColor?: SemanticColor
    /** Replaces the title and subtitle, e.g. an avatar with a name. */
    children?: ReactNode
    /** Shown before the title, e.g. a channel icon. */
    titleIcon?: ReactNode
    onBack?: () => void
    backIcon?: 'ArrowLargeLeftIcon' | 'XLargeIcon'
    backLabel?: string
    /**
     * Makes the whole bar tappable (the back and trailing buttons keep their own taps) and draws the arrow after the
     * title (ChannelTitle's `disableArrow: false`), for headers that open a details screen.
     */
    onTitlePress?: () => void
    titleLabel?: string
    trailing?: ReactNode
    /** Pads the bar below the status bar; off when the parent already does. */
    safeArea?: boolean
}

/** The stack header of the reference client (design/components/Navigator/native/NavigatorHeader). */
export function NavigatorHeader({
    title,
    subtitle,
    subtitleIcon,
    subtitleColor = 'TEXT_MUTED',
    backgroundColor = 'BACKGROUND_BASE_LOWER',
    children,
    titleIcon,
    onBack,
    backIcon = 'ArrowLargeLeftIcon',
    backLabel,
    onTitlePress,
    titleLabel,
    trailing,
    safeArea = true,
}: NavigatorHeaderProps) {
    const Bar = onTitlePress ? RipplePressable : View
    return (
        <View style={styles.container(backgroundColor, safeArea)}>
            <Bar
                style={styles.bar(safeArea)}
                {...(onTitlePress && {
                    // The title is the accessible button; the bar only widens the touch target.
                    accessible: false,
                    onPress: onTitlePress,
                })}
            >
                {onBack && (
                    <RipplePressable
                        borderless
                        radius={20}
                        accessibilityRole="button"
                        accessibilityLabel={backLabel}
                        hitSlop={12}
                        onPress={onBack}
                    >
                        <Icon name={backIcon} color="ICON_SUBTLE" />
                    </RipplePressable>
                )}
                <View
                    style={styles.title}
                    {...(onTitlePress && {
                        accessible: true,
                        accessibilityRole: 'button' as const,
                        accessibilityLabel: titleLabel,
                        accessibilityActions: [{ name: 'activate' }],
                        onAccessibilityAction: onTitlePress,
                    })}
                >
                    {children ?? (
                        <>
                            <View style={styles.titleRow}>
                                {titleIcon}
                                <Text
                                    accessibilityRole="header"
                                    variant="redesign/heading-18/bold"
                                    color="MOBILE_TEXT_HEADING_PRIMARY"
                                    lineClamp={1}
                                    style={styles.titleText}
                                >
                                    {title}
                                </Text>
                                {onTitlePress && (
                                    <Icon
                                        name="ChevronSmallRightIcon"
                                        size="xs"
                                        color="INTERACTIVE_TEXT_DEFAULT"
                                        style={styles.arrow}
                                    />
                                )}
                            </View>
                            {subtitle ? (
                                <View style={styles.subtitleRow}>
                                    {subtitleIcon}
                                    <Text
                                        variant="text-xs/medium"
                                        color={subtitleColor}
                                        lineClamp={1}
                                        style={styles.titleText}
                                    >
                                        {subtitle}
                                    </Text>
                                </View>
                            ) : null}
                        </>
                    )}
                </View>
                {trailing}
            </Bar>
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    container: (backgroundColor: SemanticColor, safeArea: boolean) => ({
        height: (safeArea ? runtime.insets.top : 0) + NAV_BAR_HEIGHT,
        // On a gradient theme the screen below already draws its colour. Not `undefined`: a theme change
        // restyles in place, and an absent value keeps the old colour.
        backgroundColor: theme.background
            ? 'transparent'
            : theme.colors[backgroundColor],
        borderBottomWidth: 1,
        borderBottomColor: theme.colors.BORDER_SUBTLE,
    }),
    // The bar takes the status bar's room too, so a pressable title's ripple fills the header up to the top.
    bar: (safeArea: boolean) => ({
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_16,
        paddingTop: safeArea ? runtime.insets.top : 0,
        paddingHorizontal: theme.space.PX_16,
    }),
    title: { flex: 1, justifyContent: 'center' },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
    },
    titleText: { flexShrink: 1 },
    // ChannelHeaderShared arrowIcon.
    arrow: { marginTop: 2, marginLeft: 2 },
    subtitleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
        marginTop: -2,
    },
}))
