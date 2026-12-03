import { useNavigation } from '@react-navigation/native'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    BOOST_TIERS,
    MAX_STICKER_FILE_SIZE,
    stickerSlots,
    stickerTier,
    stickerTierSlots,
} from '../../../core/discord/expressionLimits'
import { Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { Button } from '../../../design/components/buttons/Button'
import { SettingsScaffold } from '../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { fetchGuildStickers } from '../../../stores/expressionAdmin'
import { expressionsStore } from '../../../stores/expressions'
import { useGuildPermissions } from '../../../stores/permissions'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { EXPRESSION_ACCESS } from './actions'
import { EXPRESSION_ROUTES } from './routes'
import { StickerTierGroup } from './StickerTierGroup'
import { showStickerEdit, stickerMenuItems } from './stickerAlerts'
import { useUploaderList } from './useUploaderList'
import type { StickerWithUser } from '../../../stores/expressionAdmin'
import type { Guild } from '../../../stores/guilds'
import type { StickerFormParams } from './routes'

const KILOBYTE = 1024

/** GuildSettingsModalStickers, gated by CREATE_ or MANAGE_GUILD_EXPRESSIONS. */
export function StickersScreen() {
    const guild = useSettingsGuild(EXPRESSION_ACCESS)
    return guild ? <StickersPage guild={guild} /> : null
}

/** The upload header, then a group per boost level with the stickers in its slots. */
function StickersPage({ guild }: { guild: Guild }) {
    const session = useSession()
    const navigation = useNavigation()
    const permissions = useGuildPermissions(guild.id)
    const canManage = (permissions & Permission.MANAGE_GUILD_EXPRESSIONS) !== 0n
    // Changes with every upload, edit and delete, which fetches the list again.
    const key = useSessionStore(expressionsStore, state =>
        state.guilds[guild.id]?.stickers.map(s => `${s.id}${s.name}`).join(),
    )
    const stickers = useUploaderList(fetchGuildStickers, guild.id, key)
    const tier = stickerTier(guild.premiumTier ?? 0, guild.features)
    const openForm = (stickerId?: string) =>
        navigation.navigate(EXPRESSION_ROUTES.stickerForm, {
            guildId: guild.id,
            stickerId,
        } satisfies StickerFormParams)
    const canEdit = (sticker: StickerWithUser) =>
        canManage || sticker.user?.id === session.userId
    let offset = 0
    return (
        <SettingsScaffold title={t('serverSettings.stickers')}>
            <UploadHeader
                canCreate={
                    (permissions & Permission.CREATE_GUILD_EXPRESSIONS) !==
                        0n &&
                    stickers !== undefined &&
                    stickers.length <
                        stickerSlots(guild.premiumTier ?? 0, guild.features)
                }
                onCreate={() => openForm()}
            />
            {stickers ? (
                BOOST_TIERS.map(level => {
                    const slots = stickerTierSlots(level)
                    const inTier = stickers.slice(offset, offset + slots)
                    offset += slots
                    return (
                        <StickerTierGroup
                            key={level}
                            tier={level}
                            unlocked={tier >= level}
                            slots={slots}
                            stickers={inTier}
                            canEdit={canEdit}
                            onPress={sticker =>
                                showStickerEdit(session, guild.id, sticker)
                            }
                            menuItems={sticker =>
                                stickerMenuItems(session, guild.id, sticker)
                            }
                        />
                    )
                })
            ) : (
                <ActivityIndicator />
            )}
        </SettingsScaffold>
    )
}

/** "Upload a file", the file types and the Create Sticker button. */
function UploadHeader({
    canCreate,
    onCreate,
}: {
    canCreate: boolean
    onCreate: () => void
}) {
    return (
        <View style={styles.header}>
            <Text variant="heading-md/semibold">
                {t('serverSettings.expression.uploadFile')}
            </Text>
            <Text variant="text-sm/medium" color="TEXT_MUTED">
                {t('serverSettings.expression.stickerFileType', {
                    fileSize: `${MAX_STICKER_FILE_SIZE / KILOBYTE} KB`,
                })}
            </Text>
            <Button
                text={
                    canCreate
                        ? t('serverSettings.expression.createSticker')
                        : t('serverSettings.expression.noStickerSlots')
                }
                disabled={!canCreate}
                onPress={onCreate}
            />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    header: { gap: theme.space.PX_8 },
}))
