import { useNavigation, useRoute } from '@react-navigation/native'
import { useState } from 'react'
import {
    DEFAULT_STICKER_MIME_TYPE,
    MAX_STICKER_DESCRIPTION_LENGTH,
    MAX_STICKER_FILE_SIZE,
    MAX_STICKER_NAME_LENGTH,
    MIN_STICKER_NAME_LENGTH,
    STICKER_MIME_TYPES,
} from '../../../core/discord/expressionLimits'
import { useSession, useSessionStore } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { TextInput } from '../../../design/components/inputs/TextInput'
import {
    HeaderSubmit,
    SettingsScaffold,
} from '../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { updateSticker, uploadSticker } from '../../../stores/expressionAdmin'
import { expressionsStore } from '../../../stores/expressions'
import { pickFiles } from '../../upload/pickers'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { EXPRESSION_ACCESS, runExpressionAction } from './actions'
import type { PickedItem } from '../../upload/pickers'
import type { StickerFormParams } from './routes'

const KILOBYTE = 1024

/** The file name without its extension, as the first sticker name. */
const nameOf = (filename: string | undefined) =>
    (filename ?? '').replace(/\.[^.]*$/, '').slice(0, MAX_STICKER_NAME_LENGTH)

/** GuildSettingsStickerCreate: uploads a sticker, or edits one's name, related emoji and description. */
export function StickerFormScreen() {
    const guild = useSettingsGuild(EXPRESSION_ACCESS)
    const { guildId, stickerId } = useRoute().params as StickerFormParams
    const session = useSession()
    const navigation = useNavigation()
    const sticker = useSessionStore(expressionsStore, state =>
        state.guilds[guildId]?.stickers.find(s => s.id === stickerId),
    )
    const [file, setFile] = useState<PickedItem>()
    const [name, setName] = useState(sticker?.name ?? '')
    const [tags, setTags] = useState(sticker?.tags ?? '')
    const [description, setDescription] = useState(sticker?.description ?? '')
    const [submitting, setSubmitting] = useState(false)
    if (!guild) return null

    const tooBig = (file?.size ?? 0) > MAX_STICKER_FILE_SIZE
    const ready =
        name.trim().length >= MIN_STICKER_NAME_LENGTH &&
        tags.trim() !== '' &&
        (stickerId !== undefined || (file !== undefined && !tooBig))
    const pick = async () => {
        const [picked] = await pickFiles({
            multiple: false,
            type: STICKER_MIME_TYPES,
        })
        if (!picked) return
        setFile(picked)
        if (!name) setName(nameOf(picked.filename))
    }
    const save = async () => {
        const fields = {
            name: name.trim(),
            tags: tags.trim(),
            description: description.trim(),
        }
        setSubmitting(true)
        const saved = await runExpressionAction(
            stickerId
                ? updateSticker(session, guildId, stickerId, fields)
                : uploadSticker(
                      session,
                      guildId,
                      {
                          uri: file?.uri ?? '',
                          name: file?.filename ?? fields.name,
                          type: file?.mimeType ?? DEFAULT_STICKER_MIME_TYPE,
                      },
                      fields,
                  ),
        )
        setSubmitting(false)
        if (saved) navigation.goBack()
    }
    return (
        <SettingsScaffold
            title={t(
                stickerId
                    ? 'serverSettings.expression.updateSticker'
                    : 'serverSettings.expression.uploadSticker',
            )}
            trailing={
                <HeaderSubmit
                    label={t('serverSettings.expression.save')}
                    enabled={ready}
                    submitting={submitting}
                    onPress={save}
                />
            }
        >
            {stickerId === undefined && (
                <Button
                    variant="secondary"
                    text={
                        file?.filename ??
                        t('serverSettings.expression.uploadFile')
                    }
                    onPress={pick}
                />
            )}
            {stickerId === undefined && (
                <Text
                    variant="text-sm/medium"
                    color={tooBig ? 'TEXT_FEEDBACK_CRITICAL' : 'TEXT_MUTED'}
                >
                    {t('serverSettings.expression.stickerFileHint', {
                        fileSize: `${MAX_STICKER_FILE_SIZE / KILOBYTE} KB`,
                    })}
                </Text>
            )}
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
        </SettingsScaffold>
    )
}
