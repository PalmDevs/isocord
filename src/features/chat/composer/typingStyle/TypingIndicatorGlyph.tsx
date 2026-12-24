import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    effectiveTypingIndicatorAnimation,
    hasTypingIndicatorEmojis,
} from '../../../../core/discord/typingIndicatorStyle'
import { Ellipsis } from '../../../../design/components/Ellipsis'
import { TypingIndicatorEmoji } from './TypingIndicatorEmoji'
import type { TypingIndicatorStyle } from '../../../../core/discord/typingIndicatorStyle'

/** CustomTypingIndicatorDisplay's emojiSize. */
const EMOJI_SIZE = 14

/** CustomTypingIndicatorGlyph: the style's three emojis, a quarter of their size apart, else the dots. */
export function TypingIndicatorGlyph({
    style,
}: {
    style: TypingIndicatorStyle
}) {
    if (!hasTypingIndicatorEmojis(style)) return <Ellipsis />
    const animation = effectiveTypingIndicatorAnimation(style)
    return (
        <View style={styles.row}>
            {style.emojis.map((emoji, index) => (
                <TypingIndicatorEmoji
                    // biome-ignore lint/suspicious/noArrayIndexKey: the slots of a fixed-length style
                    key={index}
                    emoji={emoji}
                    index={index}
                    count={style.emojis.length}
                    animation={animation}
                    size={EMOJI_SIZE}
                />
            ))}
        </View>
    )
}

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: EMOJI_SIZE / 4,
    },
})
