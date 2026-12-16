import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ActivityIndicator } from '../ActivityIndicator'
import { RipplePressable } from '../buttons/RipplePressable'
import { Text } from '../Text'
import { NavigatorHeader } from './NavigatorHeader'
import { RevealScrollView } from './RevealScrollView'
import type { ReactNode } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'

/** How close to the bottom, in dp, the content asks for more. */
const END_REACHED_DISTANCE = 400

/**
 * A settings page: a back button and a title over its scrolling content, as Channel and Server Settings use.
 * `onEndReached` asks for more near the bottom, for content that loads in pages.
 */
export function SettingsScaffold({
    title,
    trailing,
    onEndReached,
    children,
}: {
    title: string
    trailing?: ReactNode
    onEndReached?: () => void
    children: ReactNode
}) {
    const navigation = useNavigation()
    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, contentSize, layoutMeasurement } =
            event.nativeEvent
        if (
            contentOffset.y + layoutMeasurement.height >=
            contentSize.height - END_REACHED_DISTANCE
        )
            onEndReached?.()
    }
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={title}
                onBack={() => navigation.goBack()}
                trailing={trailing}
                backgroundColor="MOBILE_ACTIONSHEET_BACKGROUND"
            />
            <RevealScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                onScroll={onEndReached && onScroll}
                scrollEventThrottle={onEndReached && 100}
            >
                {children}
            </RevealScrollView>
        </View>
    )
}

/** The header's text button that saves (HeaderTextButton), a spinner while it works (HeaderSubmittingIndicator). */
export function HeaderSubmit({
    label,
    enabled,
    submitting,
    onPress,
}: {
    label: string
    enabled: boolean
    submitting: boolean
    onPress: () => void
}) {
    if (submitting) return <ActivityIndicator size="small" />
    return (
        <RipplePressable
            borderless
            radius={24}
            accessibilityRole="button"
            accessibilityState={{ disabled: !enabled }}
            hitSlop={12}
            disabled={!enabled}
            onPress={onPress}
        >
            <Text
                variant="text-md/medium"
                color={enabled ? 'TEXT_BRAND' : 'TEXT_MUTED'}
            >
                {label}
            </Text>
        </RipplePressable>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    container: {
        flex: 1,
        // Our own, the reference's is flat: on a gradient theme the gradient below shows through ThemedGradient `mix`.
        backgroundColor: theme.background
            ? theme.colors.BACKGROUND_BASE_LOWEST
            : theme.colors.MOBILE_ACTIONSHEET_BACKGROUND,
    },
    content: {
        padding: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_32,
        gap: theme.space.PX_24,
    },
}))
