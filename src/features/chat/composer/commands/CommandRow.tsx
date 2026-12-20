import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { CommandType } from '../../../../core/discord/commands'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import { AppIcon } from './AppIcon'
import type { Command } from './catalog'

/** Whether the command is a slash command: user and message commands go by their name alone. */
const slashed = (command: Command) =>
    !command.root || command.root.type === CommandType.CHAT

/** ApplicationCommandItem's applicationCommandIcon. */
const ICON_SIZE = 32

/**
 * ApplicationCommandItem: the application's icon (left out under its own section header), the command's name over
 * its description, and the application's name on the right.
 */
export function CommandRowContent({
    command,
    showIcon,
}: {
    command: Command
    showIcon: boolean
}) {
    const { theme } = useUnistyles()
    return (
        <>
            {showIcon && (
                <AppIcon
                    application={command.application}
                    size={ICON_SIZE}
                    radius={theme.radii.lg}
                    fallback="SlashBoxIcon"
                    fallbackSize="md"
                />
            )}
            <View style={styles.text}>
                <Text
                    variant="body-md/semibold"
                    color="MOBILE_TEXT_HEADING_PRIMARY"
                    lineClamp={1}
                >
                    {slashed(command) ? `/${command.name}` : command.name}
                </Text>
                <Text variant="body-xs/medium" lineClamp={1}>
                    {command.description}
                </Text>
            </View>
            <Text
                variant="heading-xs/medium"
                color="TEXT_MUTED"
                lineClamp={1}
                style={styles.section}
            >
                {command.application?.name ?? t('commands.builtIn')}
            </Text>
        </>
    )
}

const styles = StyleSheet.create(theme => ({
    text: { flexShrink: 1 },
    section: { marginLeft: 'auto', paddingLeft: theme.space.PX_16 },
}))
