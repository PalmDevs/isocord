import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { PixelRatio, ScrollView, View } from 'react-native'
import Animated, {
    useAnimatedStyle,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { scheduleOnRN } from 'react-native-worklets'
import { StickerFormat } from '../../../../core/discord/expressionTypes'
import { useSessionStore } from '../../../../core/react'
import { StatusAvatar } from '../../../../design/components/avatars/StatusAvatar'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Emoji } from '../../../../design/components/Emoji'
import { Text } from '../../../../design/components/Text'
import { Icon } from '../../../../design/icons/Icon'
import { FADE_TIMING, TIMING_STANDARD } from '../../../../design/tokens/motion'
import { t } from '../../../../i18n'
import { presencesStore } from '../../../../stores/presences'
import { stickerUrl } from '../../../expressions/picker/emojiImage'
import { useChannelIcon } from '../../../servers/useChannelIcon'
import { hexColor } from '../../color'
import { channelMentionText } from '../parsing/parse'
import { useSteadyRows } from './useSteadyRows'
import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { Channel } from '../../../../stores/channels/channels'
import type { User } from '../../../../stores/users'
import type { SearchEmoji, Sticker } from '../../../expressions'
import type { Item, Suggestion } from './search'

/** AUTOCOMPLETE_ROW_HEIGHT of the reference. */
export const ROW_HEIGHT = 48
export const MAX_VISIBLE_ROWS = 5
/** Rows of the `:name` autocomplete's emoji section on screen at once; the rest scroll. */
const MAX_VISIBLE_EMOJI_ROWS = 3
/** Autocomplete's AUTOCOMPLETE_STICKER_NODE_SIZE and _MARGIN, and the sticker drawn in it. */
const STICKER_NODE_SIZE = 56
const STICKER_NODE_MARGIN = 4
const STICKER_SIZE = 40
const USER_AVATAR_SIZE = 28
/** Space under the stickers' row (stickers' marginBottom). */
const STICKERS_BOTTOM = 12
/** A section title's vertical margins (sectionTitle's marginVertical, PX_12 on each side). */
const TITLE_MARGINS = 24
const DIVIDER_HEIGHT = 1

export const emojiName = (emoji: SearchEmoji) =>
    emoji.type === 'custom' ? emoji.name : emoji.uniqueName

/** Returns the text an item replaces the typed range with, a space after it. */
export function replacementText(item: Item): string {
    switch (item.kind) {
        case 'emoji':
            // Custom emojis stay `:name:` until sent (resolveEmoji); unicode ones are the character.
            return `${item.emoji.type === 'custom' ? `:${item.emoji.name}:` : item.emoji.surrogates} `
        case 'user':
        case 'role':
        case 'special':
            return `@${item.name} `
        case 'channel':
            return `${channelMentionText(item.mention)} `
    }
}

function EmojiGlyph({ emoji }: { emoji: SearchEmoji }) {
    return emoji.type === 'custom' ? (
        <Emoji emoji={emoji} style={styles.emoji} />
    ) : (
        <Text variant="body-lg/normal">{emoji.surrogates}</Text>
    )
}

/** Autocomplete's User avatar. A user without a presence is offline (PresenceStore.getStatus). */
function UserAvatar({ user }: { user: User }) {
    const presence = useSessionStore(
        presencesStore,
        state => state.presences[user.id],
    )
    return (
        <StatusAvatar
            user={user}
            size={USER_AVATAR_SIZE}
            status={presence?.status ?? 'offline'}
            mobile={presence?.mobile}
            streaming={presence?.streaming}
        />
    )
}

/** Autocomplete's channel row icon: getChannelIconWithGuild. */
function ChannelSuggestionIcon({ channel }: { channel: Channel }) {
    const icon = useChannelIcon(channel, { withGuildRules: true })
    return <Icon name={icon} color="TEXT_MUTED" />
}

export function ItemContent({ item }: { item: Item }) {
    switch (item.kind) {
        case 'emoji':
            return (
                <>
                    <EmojiGlyph emoji={item.emoji} />
                    <Text variant="body-md/medium" lineClamp={1}>
                        :{emojiName(item.emoji)}:
                    </Text>
                </>
            )
        case 'user':
            return (
                <>
                    <UserAvatar user={item.user} />
                    <Text variant="body-md/medium" lineClamp={1}>
                        {item.name}
                    </Text>
                    <Text
                        variant="body-sm/medium"
                        color="TEXT_MUTED"
                        lineClamp={1}
                    >
                        {item.user.username}
                    </Text>
                </>
            )
        case 'role':
            // Autocomplete's Role: the role's colour, or the label's INTERACTIVE_TEXT_ACTIVE when it has none. A
            // style with an undefined colour would override the Text's own and draw it black.
            return (
                <Text
                    variant="body-md/medium"
                    color="INTERACTIVE_TEXT_ACTIVE"
                    lineClamp={1}
                    style={item.color ? { color: hexColor(item.color) } : null}
                >
                    @{item.name}
                </Text>
            )
        case 'special':
            return (
                <>
                    <Text variant="body-md/medium">@{item.name}</Text>
                    <Text variant="body-sm/medium" color="TEXT_MUTED">
                        {item.name === 'everyone'
                            ? t('composer.autocomplete.mention.everyone')
                            : t('composer.autocomplete.mention.here')}
                    </Text>
                </>
            )
        case 'channel':
            return (
                <>
                    <ChannelSuggestionIcon channel={item.channel} />
                    <Text
                        variant="body-md/medium"
                        lineClamp={1}
                        style={styles.channelName}
                    >
                        {item.channel.name}
                    </Text>
                    {item.category != null && (
                        <Text
                            variant="body-sm/medium"
                            color="TEXT_MUTED"
                            lineClamp={1}
                        >
                            {item.category}
                        </Text>
                    )}
                </>
            )
    }
}

/** AutocompleteWrapper's section title: the message with its `{prefix}` (what was typed) in bold. */
function SectionTitle({
    message,
    prefix,
}: {
    message: string
    prefix: string
}) {
    const [before, after] = message.split('{prefix}')
    return (
        <View style={styles.sectionTitle}>
            <Text variant="body-sm/semibold" lineClamp={1}>
                {before}
                <Text variant="body-sm/semibold">{prefix}</Text>
                {after}
            </Text>
        </View>
    )
}

/**
 * Returns the list rows of `suggestion` (useSteadyRows, held while `typed` stays the same) and the height they take
 * in an AutocompleteBox: the rows on screen, and for EMOJIS_AND_STICKERS each section's title (a scaled line of
 * text and its margins), the stickers' row with the space below it, and the divider between them.
 * `typed` is what was typed for the suggestion, trigger included.
 */
export function useSuggestionRows(
    suggestion: Suggestion | null,
    typed: string | null,
) {
    const { theme } = useUnistyles()
    const query = suggestion?.query
    const list = useSteadyRows(
        suggestion && !suggestion.bar ? suggestion.items : null,
        typed,
        query === undefined ? MAX_VISIBLE_ROWS : MAX_VISIBLE_EMOJI_ROWS,
    )
    const stickers = suggestion?.stickers ?? []
    const titleHeight =
        theme.text['body-sm/semibold'].lineHeight * PixelRatio.getFontScale() +
        TITLE_MARGINS
    let height = 0
    if (list && query === undefined)
        height = Math.min(list.length, MAX_VISIBLE_ROWS) * ROW_HEIGHT
    else if (list) {
        if (stickers.length > 0)
            height += titleHeight + STICKER_NODE_SIZE + STICKERS_BOTTOM
        if (stickers.length > 0 && list.length > 0) height += DIVIDER_HEIGHT
        if (list.length > 0)
            height +=
                titleHeight +
                Math.min(list.length, MAX_VISIBLE_EMOJI_ROWS) * ROW_HEIGHT
    }
    return { list, query, stickers, height }
}

/**
 * The rows of a list suggestion: mentions and channels in one scrolling list, or AutocompleteWrapper's
 * EMOJIS_AND_STICKERS sections, stickers in a row then the emojis.
 */
export function SuggestionList({
    list,
    query,
    stickers,
    onPick,
    onPickSticker,
}: {
    list: Item[]
    query: string | undefined
    stickers: Sticker[]
    onPick: (item: Item) => void
    onPickSticker?: (sticker: Sticker) => void
}) {
    const rows = list.map(item => (
        <RipplePressable
            key={item.key}
            onPress={() => onPick(item)}
            style={styles.row}
        >
            <ItemContent item={item} />
        </RipplePressable>
    ))
    if (query === undefined)
        return (
            <ScrollView
                keyboardShouldPersistTaps="always"
                style={styles.rows(MAX_VISIBLE_ROWS)}
            >
                {rows}
            </ScrollView>
        )
    return (
        <>
            {stickers.length > 0 && (
                <>
                    <SectionTitle
                        message={t('composer.autocomplete.stickers')}
                        prefix={query}
                    />
                    <StickerRow stickers={stickers} onPick={onPickSticker} />
                </>
            )}
            {stickers.length > 0 && list.length > 0 && (
                <View style={styles.divider} />
            )}
            {list.length > 0 && (
                <>
                    <SectionTitle
                        message={t('composer.autocomplete.emoji')}
                        prefix={`:${query}`}
                    />
                    <ScrollView
                        keyboardShouldPersistTaps="always"
                        nestedScrollEnabled
                        style={styles.rows(MAX_VISIBLE_EMOJI_ROWS)}
                    >
                        {rows}
                    </ScrollView>
                </>
            )}
        </>
    )
}

/** The EMOJIS_AND_STICKERS stickers section: one scrolling row. */
function StickerRow({
    stickers,
    onPick,
}: {
    stickers: Sticker[]
    onPick?: (sticker: Sticker) => void
}) {
    return (
        <ScrollView
            horizontal
            keyboardShouldPersistTaps="always"
            showsHorizontalScrollIndicator={false}
            style={styles.stickers}
            contentContainerStyle={styles.stickersContent}
        >
            {stickers.map(sticker => (
                <RipplePressable
                    key={sticker.id}
                    accessibilityRole="button"
                    accessibilityLabel={sticker.name}
                    onPress={() => onPick?.(sticker)}
                    style={styles.sticker}
                >
                    {sticker.format_type === StickerFormat.LOTTIE ? (
                        <Icon name="StickerIcon" size="md" color="TEXT_MUTED" />
                    ) : (
                        <Image
                            source={stickerUrl(sticker, 96)}
                            contentFit="contain"
                            autoplay={false}
                            style={styles.stickerImage}
                        />
                    )}
                </RipplePressable>
            ))}
        </ScrollView>
    )
}

/**
 * AutocompleteWrapper's autocompleteContainer: useAutocompleteAnimatedHeightStyles times its height towards
 * `height` and its borders (withTiming with timingPresets.timingStandard) whenever that changes, so it grows and
 * shrinks with its results. `height` is worked out from the rows rather than measured, as there: the rows have
 * fixed heights. What it holds is pinned to its `pin` edge, which stays put while it grows from the other.
 * Unlike the reference, which sinks it back to nothing, it fades out at the height it had when `height` drops to 0,
 * keeping what it last showed without taking touches, and unmounts once it is gone.
 */
export function AutocompleteBox({
    height: content,
    pin,
    style,
    children,
}: {
    height: number
    pin: 'top' | 'bottom'
    style?: StyleProp<ViewStyle>
    children: ReactNode
}) {
    const { theme } = useUnistyles()
    const mobile = theme.modules.mobile
    const open = content > 0
    const height = open
        ? content +
          mobile.CHAT_INPUT_FLOATING_ACCESSORY_TOP_BORDER_WIDTH +
          mobile.CHAT_INPUT_FLOATING_ACCESSORY_BORDER_WIDTH
        : 0
    const [mounted, setMounted] = useState(open)
    const [shown, setShown] = useState(children)
    if (open && !mounted) setMounted(true)
    if (open && shown !== children) setShown(children)
    const animated = useSharedValue(0)
    const opacity = useSharedValue(1)

    useEffect(() => {
        if (!mounted) {
            // Gone: the next open rises from nothing again.
            animated.set(0)
            opacity.set(1)
            return
        }
        if (open) {
            // A new height takes over from wherever the last one had got to; a fade out under way turns back.
            animated.set(withTiming(height, TIMING_STANDARD))
            opacity.set(withTiming(1, FADE_TIMING))
        } else
            opacity.set(
                withTiming(0, FADE_TIMING, finished => {
                    if (finished) scheduleOnRN(setMounted, false)
                }),
            )
    }, [height, open, mounted, animated, opacity])

    const animatedStyle = useAnimatedStyle(() => ({
        height: animated.get(),
        opacity: opacity.get(),
    }))
    if (!mounted) return null

    return (
        <Animated.View
            pointerEvents={open ? 'auto' : 'none'}
            style={[styles.box, style, animatedStyle]}
        >
            {/* The theme's colours on a plain View: the compiler caches the animated view's style array, which kept
                the theme it first mounted with. */}
            <View style={styles.frame}>
                {/* Absolute, so it keeps its own height rather than being squeezed into the room it has so far. */}
                <View style={styles.content(pin)}>
                    {open ? children : shown}
                </View>
            </View>
        </Animated.View>
    )
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    return {
        // AutocompleteWrapper's autocompleteContainer, floating variant. Its height is animated; frame fills it with
        // the border and background.
        box: {
            overflow: 'hidden',
            borderRadius: mobile.CHAT_INPUT_FLOATING_BORDER_RADIUS,
        },
        frame: {
            flex: 1,
            overflow: 'hidden',
            borderRadius: mobile.CHAT_INPUT_FLOATING_BORDER_RADIUS,
            borderWidth: mobile.CHAT_INPUT_FLOATING_ACCESSORY_BORDER_WIDTH,
            borderTopWidth:
                mobile.CHAT_INPUT_FLOATING_ACCESSORY_TOP_BORDER_WIDTH,
            borderColor: theme.colors.MOBILE_FLOATING_ACCESSORY_BORDER,
            backgroundColor: theme.colors.MOBILE_FLOATING_ACCESSORY_BACKGROUND,
        },
        content: (pin: 'top' | 'bottom') => ({
            position: 'absolute',
            [pin]: 0,
            left: 0,
            right: 0,
        }),
        rows: (visible: number) => ({ maxHeight: ROW_HEIGHT * visible }),
        row: {
            height: ROW_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.space.PX_10,
            paddingHorizontal: theme.space.PX_16,
        },
        // Takes the room left by the category trailing, which sits at the row's end as FormRow's does.
        channelName: { flex: 1 },
        sectionTitle: {
            paddingLeft: theme.space.PX_12,
            marginVertical: theme.space.PX_12,
        },
        divider: {
            height: DIVIDER_HEIGHT,
            backgroundColor: theme.colors.MOBILE_FLOATING_ACCESSORY_BORDER,
        },
        stickers: {
            flexGrow: 0,
            height: STICKER_NODE_SIZE,
            marginBottom: STICKERS_BOTTOM,
        },
        stickersContent: {
            paddingHorizontal: theme.space.PX_12 - STICKER_NODE_MARGIN,
        },
        sticker: {
            width: STICKER_NODE_SIZE,
            height: STICKER_NODE_SIZE,
            marginHorizontal: STICKER_NODE_MARGIN,
            justifyContent: 'center',
            alignItems: 'center',
            overflow: 'hidden',
            borderRadius: theme.radii.sm,
            backgroundColor: theme.colors.BACKGROUND_MOD_NORMAL,
        },
        stickerImage: { width: STICKER_SIZE, height: STICKER_SIZE },
        emoji: { width: 28, height: 28 },
    }
})
