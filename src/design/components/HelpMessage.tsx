import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { setColorOpacity } from '../colors'
import { Icon } from '../icons/Icon'
import { rawColors } from '../tokens/generated/rawColors'
import { Text } from './Text'
import type { ReactNode } from 'react'
import type { IconName } from '../icons/Icon'

/** HelpMessageTypes, of the kinds isocord shows. */
export type HelpMessageType = 'warning' | 'error'

/** HelpMessage's 10% tint of the type's colour behind the text. */
const TINT_ALPHA = 0.1

/** getIcon and the containers of HelpMessage: the type's icon and colour. */
const LOOKS: Record<HelpMessageType, { icon: IconName; color: string }> = {
    warning: { icon: 'CircleErrorIcon', color: rawColors.YELLOW_300 },
    error: { icon: 'CircleXIcon', color: rawColors.RED_400 },
}

/** HelpMessage: an icon and text in a box tinted and bordered by its type's colour. */
export function HelpMessage({
    type,
    children,
}: {
    type: HelpMessageType
    children: ReactNode
}) {
    const look = LOOKS[type]
    return (
        <View style={styles.container(look.color)}>
            <Icon name={look.icon} size="md" style={styles.icon(look.color)} />
            <Text
                variant="text-sm/medium"
                color="TEXT_DEFAULT"
                style={styles.content}
            >
                {children}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: (color: string) => ({
        flexDirection: 'row',
        alignItems: 'center',
        padding: theme.space.PX_8,
        borderWidth: 1,
        borderRadius: theme.radii.xs,
        borderColor: color,
        backgroundColor: setColorOpacity(color, TINT_ALPHA),
    }),
    // A raw colour, as the reference's: not a semantic one Icon's `color` takes.
    icon: (color: string) => ({ tintColor: color }),
    content: { flex: 1, marginLeft: theme.space.PX_8 },
}))
