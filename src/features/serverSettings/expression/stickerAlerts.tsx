import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    MAX_STICKER_DESCRIPTION_LENGTH,
    MAX_STICKER_NAME_LENGTH,
    MIN_STICKER_NAME_LENGTH,
} from '../../../core/discord/expressionLimits'
import { TextInput } from '../../../design/components/inputs/TextInput'
import {
    AlertActionButton,
    AlertActions,
    AlertModal,
} from '../../../design/components/modals/AlertModal'
import { openAlert } from '../../../design/components/modals/alertStore'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { t } from '../../../i18n'
import { deleteSticker, updateSticker } from '../../../stores/expressionAdmin'
import { AlertBody } from '../../channelSettings/AlertBody'
import { runExpressionAction } from './actions'
import { StickerSlot } from './StickerSlot'
import type { Session } from '../../../core/session'
import type { ContextMenuItemDef } from '../../../design/components/overlays/ContextMenu'
import type { StickerWithUser } from '../../../stores/expressionAdmin'

const ALERT_KEY = 'server-settings-sticker'

/** GuildSettingsStickerCreate's edit fields as an alert under the sticker. Stays open when the save fails. */
function StickerEditAlert({
    session,
    guildId,
    sticker,
}: {
    session: Session
    guildId: string
    sticker: StickerWithUser
}) {
    const [name, setName] = useState(sticker.name)
    const [tags, setTags] = useState(sticker.tags ?? '')
    const [description, setDescription] = useState(sticker.description ?? '')
    const ready =
        name.trim().length >= MIN_STICKER_NAME_LENGTH && tags.trim() !== ''
    const save = async () => {
        const saved = await runExpressionAction(
            updateSticker(session, guildId, sticker.id, {
                name: name.trim(),
                tags: tags.trim(),
                description: description.trim(),
            }),
        )
        // A rejection keeps the alert open for another try.
        if (!saved) throw new Error('Sticker not saved')
    }
    return (
        <AlertModal
            header={<StickerSlot sticker={sticker} large />}
            title={t('serverSettings.expression.updateSticker')}
            extraContent={
                <View style={styles.fields}>
                    <TextInput
                        label={t('serverSettings.expression.stickerName')}
                        value={name}
                        onChangeText={setName}
                        maxLength={MAX_STICKER_NAME_LENGTH}
                    />
                    <TextInput
                        label={t('serverSettings.expression.relatedEmoji')}
                        value={tags}
                        onChangeText={setTags}
                        autoCapitalize="none"
                    />
                    <TextInput
                        label={t('serverSettings.expression.description')}
                        value={description}
                        onChangeText={setDescription}
                        maxLength={MAX_STICKER_DESCRIPTION_LENGTH}
                    />
                </View>
            }
            actions={
                <AlertActions>
                    <AlertActionButton
                        text={t('serverSettings.expression.save')}
                        disabled={!ready}
                        onPress={save}
                    />
                    <AlertActionButton
                        variant="secondary"
                        text={t('common.cancel')}
                    />
                </AlertActions>
            }
        />
    )
}

/** The Delete confirm, under the sticker. */
function confirmDelete(
    session: Session,
    guildId: string,
    sticker: StickerWithUser,
) {
    showConfirmModal({
        key: ALERT_KEY,
        title: t('serverSettings.expression.deleteSticker'),
        content: (
            <View style={styles.fields}>
                <StickerSlot sticker={sticker} large />
                <AlertBody
                    textKey="serverSettings.expression.deleteStickerBody"
                    values={{ name: sticker.name }}
                />
            </View>
        ),
        confirmText: t('chat.actions.deleteConfirm'),
        onConfirm: () => {
            void runExpressionAction(
                deleteSticker(session, guildId, sticker.id),
            )
        },
    })
}

/** Opens the edit alert of a sticker: what a tap on its row does, and its menu's Edit. */
export const showStickerEdit = (
    session: Session,
    guildId: string,
    sticker: StickerWithUser,
) =>
    openAlert(
        ALERT_KEY,
        <StickerEditAlert
            session={session}
            guildId={guildId}
            sticker={sticker}
        />,
    )

/** The overflow menu of a sticker: Edit and Delete, each an alert, as the emoji's menu. */
export const stickerMenuItems = (
    session: Session,
    guildId: string,
    sticker: StickerWithUser,
): ContextMenuItemDef[] => [
    {
        label: t('common.edit'),
        icon: 'PencilIcon',
        action: () => showStickerEdit(session, guildId, sticker),
    },
    {
        label: t('serverSettings.expression.deleteSticker'),
        icon: 'TrashIcon',
        variant: 'destructive',
        action: () => confirmDelete(session, guildId, sticker),
    },
]

const styles = StyleSheet.create(theme => ({
    fields: { gap: theme.space.PX_12 },
}))
