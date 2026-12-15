import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { CommandOptionType } from '../../../../core/discord/commands'
import { useSession, useSessionStore } from '../../../../core/react'
import {
    Button,
    buttonHeight,
} from '../../../../design/components/buttons/Button'
import { t } from '../../../../i18n'
import { AttachmentPreview } from '../../../upload/composerSlots'
import { commandDraftStore } from './commandStore'
import { pickCommandFile, removeCommandFile, useCommandFile } from './files'
import type { CommandOption } from '../../../../stores/commandIndex'

const PREVIEW_SIZE = 96
const BUTTON_SIZE = 'sm'

/** The attachment option the focus is on: its file panel floats over the chat in the suggestions' place. */
export const useFocusedFileOption = (
    channelId: string,
): CommandOption | undefined =>
    useSessionStore(commandDraftStore, state => {
        const draft = state.drafts[channelId]
        return draft?.command.options.find(
            option =>
                option.name === draft.focus &&
                option.type === CommandOptionType.ATTACHMENT,
        )
    })

/** The panel's height, which the floating card times its own towards: the preview's row while a file is picked. */
export function useFilePanelHeight(
    channelId: string,
    option: CommandOption | undefined,
): number {
    const { theme } = useUnistyles()
    const file = useCommandFile(channelId, option?.name ?? '')
    if (!option) return 0
    const padding = 2 * theme.space.PX_12
    const preview = file ? PREVIEW_SIZE + theme.space.PX_12 : 0
    return padding + preview + buttonHeight(BUTTON_SIZE)
}

/**
 * The focused attachment option's file, floating over the chat: its preview on top, then Remove and Choose a file
 * on the right. Departs from the reference, which opens its media keyboard for the option.
 */
export function CommandFilePanel({
    channelId,
    option,
}: {
    channelId: string
    option: CommandOption
}) {
    const session = useSession()
    const { name } = option
    const file = useCommandFile(channelId, name)
    return (
        <View style={styles.root}>
            {file && (
                <View style={styles.preview}>
                    <AttachmentPreview item={file} />
                </View>
            )}
            <View style={styles.actions}>
                {file && (
                    <Button
                        text={t('composer.attachment.remove')}
                        variant="secondary"
                        size={BUTTON_SIZE}
                        onPress={() =>
                            removeCommandFile(session, channelId, name)
                        }
                    />
                )}
                <Button
                    text={t('commands.chooseFile')}
                    icon="UploadIcon"
                    size={BUTTON_SIZE}
                    onPress={() =>
                        void pickCommandFile(session, channelId, name)
                    }
                />
            </View>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    root: { padding: theme.space.PX_12, gap: theme.space.PX_12 },
    preview: {
        width: PREVIEW_SIZE,
        height: PREVIEW_SIZE,
        borderRadius: theme.radii.sm,
        overflow: 'hidden',
        backgroundColor: theme.colors.BACKGROUND_SURFACE_HIGH,
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: theme.space.PX_8,
    },
}))
