import { Image, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { emojiUrl } from '../../../../core/discord/cdn'
import { Text } from '../../../../design/components/Text'
import { hexColor } from '../../../chat/color'
import { EMOJI_SPAN } from './changes/details'
import type { SemanticColor } from '../../../../design/tokens'
import type { Span } from '../../../chat/rows/rows'
import type { AuditDetail } from './changes/details'

const EMOJI_SIZE = 16
const EMOJI_PIXELS = 48

/** One run of a change's sentence: plain, bold or a custom emoji. */
function Part({ span }: { span: Span }) {
    if (span.text.startsWith(EMOJI_SPAN))
        return (
            <Image
                source={{
                    uri: emojiUrl(
                        span.text.slice(EMOJI_SPAN.length),
                        false,
                        EMOJI_PIXELS,
                    ),
                }}
                style={styles.emoji}
            />
        )
    return span.bold ? (
        <Text variant="body-sm/semibold">{span.text}</Text>
    ) : (
        span.text
    )
}

function Change({
    detail,
    number,
    color,
}: {
    detail: AuditDetail
    number: number
    color: SemanticColor
}) {
    return (
        <View style={styles.change}>
            <Text
                variant="body-sm/semibold"
                color={color}
                style={styles.number}
            >
                {`${String(number).padStart(2, '0')} —`}
            </Text>
            <View style={styles.content}>
                <Text variant="body-sm/normal" color="TEXT_DEFAULT">
                    {detail.spans.map((span, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: the spans of a fixed message
                        <Part key={index} span={span} />
                    ))}
                    {detail.colors.map((swatch, index) => (
                        // biome-ignore lint/suspicious/noArrayIndexKey: a gradient may repeat a colour
                        <Text key={index}>
                            {' '}
                            <View style={styles.swatch(hexColor(swatch))} />
                        </Text>
                    ))}
                </Text>
                {detail.items.map((item, index) => (
                    <Text
                        // biome-ignore lint/suspicious/noArrayIndexKey: two roles may share a name
                        key={index}
                        variant="body-sm/medium"
                        color="TEXT_MUTED"
                    >
                        {item}
                    </Text>
                ))}
            </View>
        </View>
    )
}

/** renderChangeDetails: the changes of an entry, numbered in the colour of its kind, in a muted box. */
export function AuditLogChanges({
    details,
    color,
}: {
    details: AuditDetail[]
    color: SemanticColor
}) {
    return (
        <View style={styles.changes}>
            {details.map((detail, index) => (
                <Change
                    key={detail.id}
                    detail={detail}
                    number={index + 1}
                    color={color}
                />
            ))}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    changes: {
        marginTop: theme.space.PX_8,
        padding: theme.space.PX_8,
        gap: theme.space.PX_4,
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.BACKGROUND_MOD_MUTED,
    },
    change: { flexDirection: 'row', alignItems: 'flex-start' },
    number: { marginRight: theme.space.PX_8, fontVariant: ['tabular-nums'] },
    content: { flex: 1 },
    emoji: { width: EMOJI_SIZE, height: EMOJI_SIZE },
    swatch: (color: string) => ({
        width: 10,
        height: 10,
        borderRadius: theme.radii.round,
        backgroundColor: color,
    }),
}))
