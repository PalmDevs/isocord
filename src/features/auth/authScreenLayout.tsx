import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { ThemedGradient } from '../../design/components/ThemedGradient'
import type { ReactNode } from 'react'

/** Draws the gradient theme's background under each auth screen, as the main stack's screens do. */
export const authScreenLayout = ({ children }: { children: ReactNode }) => (
    <View style={styles.screen}>
        <ThemedGradient />
        {children}
    </View>
)

const styles = StyleSheet.create({ screen: { flex: 1 } })
