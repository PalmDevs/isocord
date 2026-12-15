import { Image } from 'expo-image'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { applicationIconUrl } from '../../../../core/discord/cdn'
import { useSessionStore } from '../../../../core/react'
import {
    avatarUrl,
    cdnSize,
} from '../../../../design/components/avatars/avatarUrl'
import { Icon } from '../../../../design/icons/Icon'
import { usersStore } from '../../../../stores/users'
import type { IconName, IconProps } from '../../../../design/icons/Icon'
import type { IndexApplication } from '../../../../stores/commandIndex'

/**
 * getApplicationCommandsIconSource: an application's bot avatar first (botIconFirst), then its icon, then the bot's
 * default avatar. Without an application, `fallback` on a tinted square: the reference's own images for the built-in
 * and frequently used sections are not ours to copy.
 */
export function AppIcon({
    application,
    size,
    radius,
    fallback,
    fallbackSize,
}: {
    application: IndexApplication | undefined
    size: number
    radius: number
    fallback: IconName
    fallbackSize: IconProps['size']
}) {
    const known = useSessionStore(usersStore, state =>
        application?.bot_id ? state.users[application.bot_id] : undefined,
    )
    const bot = application?.bot ?? known
    const cdn = cdnSize(size)
    const uri =
        bot?.avatar || !application?.icon
            ? bot && avatarUrl(bot, cdn)
            : applicationIconUrl(application.id, application.icon, cdn)
    const frame = { width: size, height: size, borderRadius: radius }
    if (!uri)
        return (
            <View style={[styles.fallback, frame]}>
                <Icon name={fallback} size={fallbackSize} color="ICON_MUTED" />
            </View>
        )
    return (
        <Image
            source={uri}
            recyclingKey={application?.id}
            cachePolicy="memory-disk"
            style={frame}
        />
    )
}

const styles = StyleSheet.create(theme => ({
    fallback: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.BACKGROUND_MOD_NORMAL,
    },
}))
