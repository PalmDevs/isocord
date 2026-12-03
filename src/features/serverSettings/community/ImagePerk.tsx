import { Image } from 'expo-image'
import { StyleSheet } from 'react-native-unistyles'
import { GUILD_IMAGE_ASPECT } from '../../../core/discord/guildCommunity'
import { TableRow } from '../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import { pickImage } from '../../channelSettings/pickGroupIcon'
import type { BoostLevel } from '../../../core/discord/guildCommunity'
import type { PickedIcon } from '../../channelSettings/pickGroupIcon'

/** The change of an image: nothing, a new image or its removal. */
export type ImageChange = PickedIcon | 'cleared' | undefined

/**
 * A boost perk image (GuildSettingsModalOverview's banner and invite background): a preview, a row to change it and
 * one to remove it. Ours: a locked perk is a disabled row with its level, the reference opens the boost upsell.
 */
export function ImagePerk({
    label,
    level,
    unlocked,
    currentUrl,
    change,
    onChange,
}: {
    label: string
    level: (typeof BoostLevel)[keyof typeof BoostLevel]
    unlocked: boolean
    currentUrl: string | undefined
    change: ImageChange
    onChange: (change: ImageChange) => void
}) {
    const previewUri =
        change === 'cleared'
            ? undefined
            : typeof change === 'object'
              ? change.uri
              : currentUrl
    return (
        <>
            {previewUri && <Image source={previewUri} style={styles.preview} />}
            <TableRowGroup>
                <TableRow
                    label={label}
                    subLabel={
                        unlocked
                            ? undefined
                            : t('serverSettings.community.level', { level })
                    }
                    arrow={unlocked}
                    disabled={!unlocked}
                    onPress={async () => {
                        const picked = await pickImage(GUILD_IMAGE_ASPECT)
                        if (picked) onChange(picked)
                    }}
                />
                {unlocked && previewUri && (
                    <TableRow
                        label={t('common.remove')}
                        variant="danger"
                        onPress={() => onChange('cleared')}
                    />
                )}
            </TableRowGroup>
        </>
    )
}

const styles = StyleSheet.create(theme => ({
    preview: {
        aspectRatio: GUILD_IMAGE_ASPECT[0] / GUILD_IMAGE_ASPECT[1],
        borderRadius: theme.radii.md,
        backgroundColor: theme.colors.BACKGROUND_MOD_NORMAL,
    },
}))
