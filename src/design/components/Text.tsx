import {
    StyleSheet as NativeStyleSheet,
    Text as NativeText,
} from 'react-native'
import Animated from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import GradientView from '../../native/GradientViewNativeComponent'
import type { TextProps as NativeTextProps } from 'react-native'
import type { SemanticColor, TextVariant } from '../tokens'

export interface TextProps extends NativeTextProps {
    variant?: TextVariant
    /** Pass null when an animated style owns the color. */
    color?: SemanticColor | null
    /** Maximum number of lines before truncating. */
    lineClamp?: number
    /** Fixed-width digits, for counters and timers that change in place. */
    tabularNumbers?: boolean
    /** Render a Reanimated text so `style` can hold animated styles. */
    animated?: boolean
    /**
     * Two or more ARGB colours painted across the text, left to right, in place of `color`. For enhanced role
     * colours. The text is then wrapped in a view. The view takes the text's flexShrink. Other layout styles stay on
     * the text.
     */
    gradientColors?: readonly number[]
}

export function Text({
    variant = 'body-md/normal',
    color = 'TEXT_DEFAULT',
    lineClamp,
    tabularNumbers = false,
    animated = false,
    gradientColors,
    style,
    ...props
}: TextProps) {
    const Component = animated ? Animated.Text : NativeText
    const text = (
        <Component
            numberOfLines={lineClamp}
            {...props}
            style={[styles.text(variant, color, tabularNumbers), style]}
        />
    )
    if (!gradientColors || gradientColors.length < 2) return text
    // A Text that may shrink in a row keeps doing so inside the view.
    const shrink = NativeStyleSheet.flatten(style)?.flexShrink ?? 0
    return (
        <GradientView colors={gradientColors} style={styles.gradient(shrink)}>
            {text}
        </GradientView>
    )
}

const styles = StyleSheet.create(theme => ({
    // The text keeps its own width, which the gradient spans.
    gradient: (flexShrink: number) => ({
        flexShrink,
        alignItems: 'flex-start',
    }),
    text: (
        variant: TextVariant,
        color: SemanticColor | null,
        tabularNumbers: boolean,
    ) => ({
        ...theme.text[variant],
        ...(color === null ? {} : { color: theme.colors[color] }),
        includeFontPadding: false,
        fontVariant: tabularNumbers ? ['tabular-nums' as const] : undefined,
    }),
}))
