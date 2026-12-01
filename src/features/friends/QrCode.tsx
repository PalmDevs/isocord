import { View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { encode } from 'uqr'

/** QRCode's level. */
const ERROR_CORRECTION = 'M'

/** components_native/QRCode: dark modules on white in every theme, so any scanner reads it. */
export function QrCode({
    text,
    size,
    accessibilityLabel,
}: {
    text: string
    size: number
    accessibilityLabel?: string
}) {
    const { theme } = useUnistyles()
    const { data, size: modules } = encode(text, {
        ecc: ERROR_CORRECTION,
        border: 0,
    })
    // One rectangle a module: h1v1h-1z.
    const path = data
        .flatMap((row, y) =>
            row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')),
        )
        .join('')
    return (
        <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={accessibilityLabel}
            style={styles.frame}
        >
            <Svg
                width={size}
                height={size}
                viewBox={`0 0 ${modules} ${modules}`}
            >
                <Path d={path} fill={theme.colors.BLACK} />
            </Svg>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    frame: {
        alignSelf: 'center',
        padding: theme.space.PX_16,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.WHITE,
    },
}))
