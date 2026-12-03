import { ScrollView } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import type { ReactNode } from 'react'

/** A tab of the role editor: a scrolling page laid out as SettingsScaffold's body. */
export function RolePage({ children }: { children: ReactNode }) {
    return (
        <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
        >
            {children}
        </ScrollView>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    content: {
        padding: theme.space.PX_16,
        paddingBottom: runtime.insets.bottom + theme.space.PX_32,
        gap: theme.space.PX_24,
    },
}))
