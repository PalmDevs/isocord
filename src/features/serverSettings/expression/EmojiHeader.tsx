import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    EMOJI_MAX_FILE_SIZE_KB,
    emojiSlots,
    sanitizeEmojiName,
} from '../../../core/discord/expressionLimits'
import { useSession } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { uploadEmoji } from '../../../stores/expressionAdmin'
import { pickImage } from '../../channelSettings/pickGroupIcon'
import { runExpressionAction } from './actions'
import type { Guild } from '../../../stores/guilds'

/** The emoji picker's square crop. */
const SQUARE: [number, number] = [1, 1]

/** HeaderRow: what the page is for, the upload button and the upload requirements. */
export function EmojiHeader({
    guild,
    canUpload,
}: {
    guild: Guild
    canUpload: boolean
}) {
    const session = useSession()
    const [uploading, setUploading] = useState(false)
    const upload = async () => {
        const picked = await pickImage(SQUARE)
        if (!picked) return
        setUploading(true)
        await runExpressionAction(
            uploadEmoji(
                session,
                guild.id,
                sanitizeEmojiName(picked.uri.split('/').pop() ?? ''),
                picked.dataUri,
            ),
        )
        setUploading(false)
    }
    const requirements = [
        t('serverSettings.expression.fileType'),
        t('serverSettings.expression.fileSize', {
            maxSize: EMOJI_MAX_FILE_SIZE_KB,
        }),
        t('serverSettings.expression.dimensions'),
        t('serverSettings.expression.emojiNaming'),
    ]
    return (
        <View style={styles.header}>
            <Text variant="body-sm/medium" color="TEXT_MUTED">
                {t('serverSettings.expression.emojiDescription', {
                    count: emojiSlots(guild.premiumTier ?? 0, guild.features),
                })}
            </Text>
            <Text variant="body-xs/semibold" color="TEXT_MUTED">
                {t('serverSettings.expression.requirements')}
            </Text>
            <View style={styles.list}>
                {requirements.map(text => (
                    <Text
                        key={text}
                        variant="body-xs/medium"
                        color="TEXT_MUTED"
                    >
                        {`• ${text}`}
                    </Text>
                ))}
            </View>
            {canUpload && (
                <Button
                    text={t('serverSettings.expression.uploadEmoji')}
                    loading={uploading}
                    onPress={upload}
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    header: { paddingTop: theme.space.PX_16, gap: theme.space.PX_12 },
    list: { marginLeft: theme.space.PX_8, gap: theme.space.PX_4 },
}))
