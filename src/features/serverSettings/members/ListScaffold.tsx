import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { NavigatorHeader } from '../../../design/components/layout/NavigatorHeader'
import type { ReactNode } from 'react'

/** A back button, a title and an optional action over a list, which fills the page itself. */
export function ListScaffold({
    title,
    trailing,
    children,
}: {
    title: string
    trailing?: ReactNode
    children: ReactNode
}) {
    const navigation = useNavigation()
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={title}
                onBack={() => navigation.goBack()}
                trailing={trailing}
                backgroundColor="MOBILE_ACTIONSHEET_BACKGROUND"
            />
            {children}
        </View>
    )
}

export const listStyles = StyleSheet.create((theme, runtime) => ({
    content: {
        padding: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_32,
        gap: theme.space.PX_16,
    },
}))

const styles = StyleSheet.create(theme => ({
    container: {
        flex: 1,
        backgroundColor: theme.background
            ? theme.colors.BACKGROUND_BASE_LOWEST
            : theme.colors.MOBILE_ACTIONSHEET_BACKGROUND,
    },
}))
