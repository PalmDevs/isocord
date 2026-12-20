import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Text } from './Text'
import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { TextProps } from './Text'

/** Spaces at the ends of a piece, which a line would drop from its measured width. */
const EDGE_SPACES = /^ +| +$/g
const NO_BREAK_SPACE = '\u00A0'

/**
 * Lays out a one-line message with `{name}` placeholders as a row of texts. A gradient Text can't nest in another
 * Text. So each part sits beside the template's text. The template's text keeps its width. The parts shrink by
 * their own styles.
 */
export function TextRow({
    template,
    parts,
    style,
    ...text
}: Omit<TextProps, 'children' | 'style' | 'lineClamp'> & {
    template: string
    parts: Record<string, ReactNode>
    style?: StyleProp<ViewStyle>
}) {
    return (
        <View style={[styles.row, style]}>
            {template.split(/\{(\w+)\}/).map((piece, index) => {
                if (index % 2 === 1) return parts[piece]
                if (piece === '') return null
                return (
                    <Text
                        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces never move
                        key={index}
                        {...text}
                        lineClamp={1}
                    >
                        {piece.replace(EDGE_SPACES, spaces =>
                            NO_BREAK_SPACE.repeat(spaces.length),
                        )}
                    </Text>
                )
            })}
        </View>
    )
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row' },
})
