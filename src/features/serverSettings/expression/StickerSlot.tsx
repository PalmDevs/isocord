import { Image } from 'expo-image'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { stickerImageUrl } from '../../../core/discord/cdn'
import { StickerFormat } from '../../../core/discord/expressionTypes'
import type { Sticker } from '../../../core/discord/expressionTypes'

const IMAGE_SIZE = 48
const IMAGE_CDN_SIZE = 96
/** The sticker in an alert, at the size the reference sends stickers. */
const LARGE_IMAGE_SIZE = 120
const LARGE_IMAGE_CDN_SIZE = 240

/** The sticker on its square, or large at the top of an alert. Lottie stickers have no still image, so the square stays empty. */
export function StickerSlot({
    sticker,
    large = false,
}: {
    sticker: Sticker
    /** The bigger preview at the top of an alert. */
    large?: boolean
}) {
    const extension = sticker.format_type === StickerFormat.GIF ? 'gif' : 'png'
    return (
        <View style={styles.slot(large)}>
            {sticker.format_type !== StickerFormat.LOTTIE && (
                <Image
                    source={stickerImageUrl(
                        sticker.id,
                        extension,
                        large ? LARGE_IMAGE_CDN_SIZE : IMAGE_CDN_SIZE,
                    )}
                    contentFit="contain"
                    style={styles.image(large)}
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    slot: (large: boolean) => ({
        width: large ? LARGE_IMAGE_SIZE + theme.space.PX_32 : theme.space.PX_64,
        height: large
            ? LARGE_IMAGE_SIZE + theme.space.PX_32
            : theme.space.PX_64,
        alignSelf: large ? 'center' : undefined,
        borderRadius: theme.radii.lg,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: theme.colors.BACKGROUND_BASE_LOWEST,
    }),
    image: (large: boolean) => ({
        width: large ? LARGE_IMAGE_SIZE : IMAGE_SIZE,
        height: large ? LARGE_IMAGE_SIZE : IMAGE_SIZE,
    }),
}))
