import { useNavigation } from '@react-navigation/native'
import { ScrollView, View } from 'react-native'
import { KeyboardAvoidingView } from 'react-native-keyboard-controller'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'
import { t } from '../../../i18n'
import { Icon } from '../../icons/Icon'
import { RipplePressable } from '../buttons/RipplePressable'
import { Text } from '../Text'
import { NAV_BAR_HEIGHT } from './navBarHeight'
import type { ReactNode } from 'react'

/** A page with only a back button at the top, a centred heading, and its buttons at the bottom, over the keyboard. */
export function PageScaffold({
    icon,
    title,
    description,
    footer,
    centered = false,
    children,
}: {
    /** Above the title. */
    icon?: ReactNode
    title?: ReactNode
    description?: ReactNode
    footer?: ReactNode
    /** The content is in the middle of the page. */
    centered?: boolean
    children?: ReactNode
}) {
    const navigation = useNavigation()
    const { bottom } = useSafeAreaInsets()
    return (
        <KeyboardAvoidingView
            behavior="padding"
            // The footer's own bottom inset is under the keyboard.
            keyboardVerticalOffset={-bottom}
            style={styles.page}
        >
            <View style={styles.bar}>
                <RipplePressable
                    borderless
                    radius={20}
                    accessibilityRole="button"
                    accessibilityLabel={t('common.back')}
                    hitSlop={12}
                    onPress={() => navigation.goBack()}
                >
                    <Icon name="ArrowLargeLeftIcon" color="ICON_SUBTLE" />
                </RipplePressable>
            </View>
            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content(centered, !footer)}
            >
                {title !== undefined && (
                    <View style={styles.heading}>
                        {icon}
                        <Text
                            accessibilityRole="header"
                            variant="heading-xl/bold"
                            color="MOBILE_TEXT_HEADING_PRIMARY"
                            style={styles.centeredText}
                        >
                            {title}
                        </Text>
                        {description !== undefined && (
                            <Text
                                variant="text-sm/medium"
                                color="TEXT_SUBTLE"
                                style={styles.centeredText}
                            >
                                {description}
                            </Text>
                        )}
                    </View>
                )}
                {children}
            </ScrollView>
            {footer && <View style={styles.footer}>{footer}</View>}
        </KeyboardAvoidingView>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    page: {
        flex: 1,
        paddingTop: runtime.insets.top,
        // On a gradient theme the screen below already draws its colour.
        backgroundColor: theme.background
            ? 'transparent'
            : theme.colors.BACKGROUND_BASE_LOWER,
    },
    bar: {
        height: NAV_BAR_HEIGHT,
        justifyContent: 'center',
        alignItems: 'flex-start',
        paddingHorizontal: theme.space.PX_16,
    },
    content: (centered: boolean, last: boolean) => ({
        flexGrow: 1,
        justifyContent: centered ? 'center' : undefined,
        gap: theme.space.PX_24,
        padding: theme.space.PX_16,
        paddingBottom:
            theme.space.PX_16 +
            // As tall as the bar, so centred content is in the middle of the screen.
            (centered ? NAV_BAR_HEIGHT : 0) +
            (last ? runtime.insets.bottom : 0),
    }),
    heading: { alignItems: 'center', gap: theme.space.PX_8 },
    centeredText: { textAlign: 'center' },
    footer: {
        gap: theme.space.PX_8,
        paddingTop: theme.space.PX_8,
        paddingHorizontal: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_16,
    },
}))
