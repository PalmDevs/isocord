import { Pressable } from 'react-native-gesture-handler'
import { StyleSheet } from 'react-native-unistyles'
import { Icon } from '../icons/Icon'
import { Text } from './Text'
import type { IconName } from '../icons/Icon'

/**
 * A channel mention, like the chat's native one: the channel type icon and its name on a mention-coloured pill
 * (MessageText.kt and SpanPlaceholders.kt).
 */
export function ChannelMention({
    icon,
    name,
    onPress,
}: {
    icon: IconName
    name: string
    onPress?: () => void
}) {
    return (
        <Pressable onPress={onPress} style={styles.pill}>
            <Icon name={icon} size="xs" color="MENTION_FOREGROUND" />
            <Text
                variant="text-sm/semibold"
                color="MENTION_FOREGROUND"
                lineClamp={1}
                style={styles.name}
            >
                {name}
            </Text>
        </Pressable>
    )
}

const styles = StyleSheet.create(theme => ({
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
        backgroundColor: theme.colors.MENTION_BACKGROUND,
    },
    name: { flexShrink: 1 },
}))
