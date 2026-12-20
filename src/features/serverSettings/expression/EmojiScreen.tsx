import { useNavigation } from '@react-navigation/native'
import { FlashList } from '@shopify/flash-list'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { emojiSlots } from '../../../core/discord/expressionLimits'
import { Permission } from '../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../core/react'
import { ActivityIndicator } from '../../../design/components/ActivityIndicator'
import { NavigatorHeader } from '../../../design/components/layout/NavigatorHeader'
import { Text } from '../../../design/components/Text'
import { t } from '../../../i18n'
import { fetchGuildEmojis } from '../../../stores/expressionAdmin'
import { expressionsStore } from '../../../stores/expressions'
import { useGuildPermissions } from '../../../stores/permissions'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import { EXPRESSION_ACCESS } from './actions'
import { EmojiHeader } from './EmojiHeader'
import { EmojiRow } from './EmojiRow'
import { emojiItems } from './emojiItems'
import { slotsLabel } from './slots'
import { useUploaderList } from './useUploaderList'
import type { Guild } from '../../../stores/guilds'
import type { EmojiItem } from './emojiItems'

/** GuildSettingsModalEmoji, gated by CREATE_ or MANAGE_GUILD_EXPRESSIONS. */
export function EmojiScreen() {
    const guild = useSettingsGuild(EXPRESSION_ACCESS)
    return guild ? <EmojiPage guild={guild} /> : null
}

/** ManageEmojisModal: the header, then the static and the animated emojis, each under its slots left. */
function EmojiPage({ guild }: { guild: Guild }) {
    const session = useSession()
    const navigation = useNavigation()
    const permissions = useGuildPermissions(guild.id)
    const canManage = (permissions & Permission.MANAGE_GUILD_EXPRESSIONS) !== 0n
    const canCreate = (permissions & Permission.CREATE_GUILD_EXPRESSIONS) !== 0n
    // Changes with every upload, rename and delete, which fetches the list again.
    const key = useSessionStore(expressionsStore, state =>
        state.guilds[guild.id]?.emojis.map(e => `${e.id}${e.name}`).join(),
    )
    const emojis = useUploaderList(fetchGuildEmojis, guild.id, key)
    const items = emojiItems(
        emojis ?? [],
        emojiSlots(guild.premiumTier ?? 0, guild.features),
        {
            static: t('serverSettings.expression.emoji'),
            animated: t('serverSettings.expression.animatedEmoji'),
        },
    )
    const renderItem = ({ item }: { item: EmojiItem }) => {
        if (item.type === 'section')
            return (
                <Text
                    variant="body-xs/semibold"
                    color="TEXT_DEFAULT"
                    style={styles.section}
                >
                    {`${item.title} - ${slotsLabel(item.left)}`}
                </Text>
            )
        const { emoji } = item
        return (
            <EmojiRow
                guildId={guild.id}
                emoji={emoji}
                disabled={
                    !(canManage || emoji.user?.id === session.userId) ||
                    emoji.available === false
                }
                start={item.start}
                end={item.end}
            />
        )
    }
    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('serverSettings.emoji')}
                onBack={() => navigation.goBack()}
                backgroundColor="MOBILE_ACTIONSHEET_BACKGROUND"
            />
            <FlashList
                data={items}
                keyExtractor={item => item.key}
                getItemType={item => item.type}
                renderItem={renderItem}
                ListHeaderComponent={
                    <EmojiHeader guild={guild} canUpload={canCreate} />
                }
                ListEmptyComponent={
                    emojis ? <NoEmoji /> : <ActivityIndicator />
                }
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
            />
        </View>
    )
}

/** The reference's EmptyState, without its illustration. */
function NoEmoji() {
    return (
        <View style={styles.empty}>
            <Text variant="heading-xs/semibold" color="TEXT_STRONG">
                {t('serverSettings.expression.noEmoji')}
            </Text>
            <Text variant="body-sm/medium" color="TEXT_MUTED">
                {t('serverSettings.expression.noEmojiBody')}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create((theme, runtime) => ({
    container: {
        flex: 1,
        backgroundColor: theme.background
            ? theme.colors.BACKGROUND_BASE_LOWEST
            : theme.colors.MOBILE_ACTIONSHEET_BACKGROUND,
    },
    content: {
        paddingHorizontal: theme.space.PX_12,
        paddingBottom: runtime.insets.bottom + theme.space.PX_32,
    },
    section: { paddingVertical: theme.space.PX_16 },
    empty: {
        paddingTop: theme.space.PX_32,
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
}))
