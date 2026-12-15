import { StyleSheet } from 'react-native-unistyles'
import { Text } from '../../../../design/components/Text'
import { Icon } from '../../../../design/icons/Icon'
import { t } from '../../../../i18n'
import { PressableOpacity } from '../floating'
import { useCommandDraft } from './useCommandDraft'
import { useOptionErrors } from './useCommandReady'

/** What the context bar says of the command: the focused option, or the command itself. */
export interface CommandInfo {
    title: string
    description: string
    /** What keeps the focused option from being sent, once it shows (useOptionErrors). */
    error: string | null
}

/** The command or focused option the context bar shows, or undefined without a command. */
export function useCommandInfo(channelId: string): CommandInfo | undefined {
    const draft = useCommandDraft(channelId)
    const errors = useOptionErrors(channelId, draft)
    if (!draft) return undefined
    const option = draft.command.options.find(
        other => other.name === draft.focus,
    )
    if (!option)
        return {
            title: `/${draft.command.name}`,
            description: draft.command.description,
            error: null,
        }
    return {
        title: option.name,
        description: option.description,
        error: errors[option.name] ?? null,
    }
}

/**
 * The context bar's content while a command is filled in: the focused option's name and full description, or the
 * command's, and a button that drops the command. A departure from the reference, which shows them in a panel of
 * its own above the input.
 */
export function CommandBarContent({
    info,
    onClose,
}: {
    info: CommandInfo
    onClose: () => void
}) {
    return (
        <>
            {/* The error takes the description's place, in red. */}
            <Text
                variant="text-sm/medium"
                color="TEXT_MUTED"
                style={styles.text}
            >
                <Text variant="text-sm/semibold" color="TEXT_STRONG">
                    {info.title}
                </Text>
                {'  '}
                {info.error === null ? (
                    info.description
                ) : (
                    <Text
                        variant="text-sm/medium"
                        color="TEXT_FEEDBACK_CRITICAL"
                    >
                        {info.error}
                    </Text>
                )}
            </Text>
            <PressableOpacity
                accessibilityRole="button"
                accessibilityLabel={t('composer.cancel')}
                hitSlop={14}
                onPress={onClose}
            >
                <Icon
                    name="CircleXIcon"
                    size="xs"
                    color="INTERACTIVE_ICON_DEFAULT"
                />
            </PressableOpacity>
        </>
    )
}

const styles = StyleSheet.create({
    text: { flex: 1 },
})
