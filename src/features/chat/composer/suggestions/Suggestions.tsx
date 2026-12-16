import { useEffect } from 'react'
import Animated, {
    FadeIn,
    FadeOut,
    useAnimatedStyle,
    useSharedValue,
    withDelay,
    withSpring,
} from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../../../core/react'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Emoji } from '../../../../design/components/Emoji'
import {
    FADE_TIMING,
    STANDARD_EASING,
    SUGGESTION_ENTRANCE_SPRING,
} from '../../../../design/tokens/motion'
import { settingsStore } from '../../../../stores/settings/settingsStore'
import {
    ensureExpressionData,
    recordEmojiUsage,
    recordStickerUsage,
} from '../../../expressions'
import { emojiImageUrl } from '../../../expressions/picker/emojiImage'
import { useComposer, useComposerState } from '../state/useComposer'
import { toast } from '../toast'
import {
    AutocompleteBox,
    emojiName,
    replacementText,
    SuggestionList,
    useSuggestionRows,
} from './SuggestionList'
import type { ReactNode } from 'react'
import type { SharedValue } from 'react-native-reanimated'
import type { Sticker } from '../../../expressions'
import type { Item, Suggestion } from './search'

/** EmojiSuggestionBarSmall's emoji: EmojiPickerListConstants.IMAGE_SIZE. */
const BAR_EMOJI_SIZE = 33
const BAR_PADDING = 8
const BAR_BORDER = 1
/** The bar's height, and the room above the card it takes with its margin: the jump button rises above both. */
export const SUGGESTION_BAR_HEIGHT =
    BAR_EMOJI_SIZE + 2 * (BAR_PADDING + BAR_BORDER)
export const SUGGESTION_BAR_MARGIN = 8

/**
 * Suggested emoji in the bar: EmojiSuggestionBarUtils.EmojiEntranceAnimation, a spring in of scale and opacity,
 * 20 ms after the one before it.
 */
function EmojiEntrance({
    index,
    children,
}: {
    index: number
    children: ReactNode
}) {
    const progress = useSharedValue(0)
    useEffect(() => {
        progress.set(
            withDelay(20 * index, withSpring(1, SUGGESTION_ENTRANCE_SPRING)),
        )
    }, [index, progress])
    const style = useAnimatedStyle(() => ({
        opacity: progress.get(),
        transform: [{ scale: progress.get() }],
    }))
    return <Animated.View style={style}>{children}</Animated.View>
}

/**
 * EmojiSuggestionBarSmallAnimated: the emojis for the plain word typed. Its opacity follows the room it takes
 * (useSuggestionBarHeight, SUGGESTION_BAR_HEIGHT_TIMING: 250 ms with the standard easing), so it fades in and out.
 */
function EmojiBar({
    bar,
    onPick,
}: {
    bar: Item[]
    onPick: (item: Item) => void
}) {
    const animate = useSessionStore(
        settingsStore,
        state => state.textAndImages.animateEmoji ?? true,
    )
    // getEmojiEntranceKey: a new set of emojis springs in again.
    const barKey = bar.map(item => item.key).join(',')
    return (
        <Animated.View
            entering={FadeIn.duration(FADE_TIMING.duration).easing(
                STANDARD_EASING,
            )}
            exiting={FadeOut.duration(FADE_TIMING.duration).easing(
                STANDARD_EASING,
            )}
            style={styles.bar}
        >
            {bar.map((item, index) =>
                item.kind === 'emoji' ? (
                    <EmojiEntrance key={`${barKey}:${item.key}`} index={index}>
                        <RipplePressable
                            borderless
                            accessibilityLabel={`:${emojiName(item.emoji)}:`}
                            onPress={() => onPick(item)}
                        >
                            <Emoji
                                source={emojiImageUrl(item.emoji, animate)}
                                style={styles.barEmoji}
                            />
                        </RipplePressable>
                    </EmojiEntrance>
                ) : null,
            )}
        </Animated.View>
    )
}

/**
 * Renders the autocomplete for `:emoji`, `@` mentions and `#` channels, and the emoji bar for the plain word typed.
 * Both float over the chat, down to `listAnchor` and `barAnchor`: the tops of the accessories and of the card.
 * The bar sits `barLift` higher, above the typing row.
 * `suggestion` comes from useSuggestion.
 * `commands`, the slash command list (CommandList) or an attachment option's file panel with its height, takes the
 * list's place.
 */
export function Suggestions({
    suggestion,
    commands,
    listAnchor,
    barAnchor,
    lift,
}: {
    suggestion: Suggestion | null
    commands?: { height: number; node: ReactNode } | null
    listAnchor: number
    barAnchor: number
    lift: SharedValue<number>
}) {
    const session = useSession()
    const composer = useComposer()

    useEffect(() => {
        void ensureExpressionData(session)
    }, [session])

    // What was typed for the suggestion, trigger included: the query useSteadyRows holds the rows for.
    const typed = useComposerState(state =>
        suggestion ? state.text.slice(suggestion.start, suggestion.end) : null,
    )

    const range = suggestion && {
        location: suggestion.start,
        length: suggestion.end - suggestion.start,
    }

    // The text the rows were made from. A second fast tap lands after the first replacement is reported but before
    // the rows re-render, and would replace the same range of the new text. The native input drops an earlier one
    // by its stale editId.
    const text = useComposerState(state => state.text)
    const stale = () => composer.getText() !== text

    const pickSticker = (sticker: Sticker) => {
        if (!range || stale()) return
        composer.replaceRange(range, '')
        void composer.sendSticker(sticker).then(ok => {
            if (ok) recordStickerUsage(session, sticker)
            else toast('Could not send the sticker')
        })
    }

    const pick = (item: Item) => {
        if (!range || stale()) return
        if (item.kind === 'emoji') recordEmojiUsage(session, item.emoji)
        composer.replaceRange(range, replacementText(item))
    }

    const bar = suggestion?.bar ? suggestion.items : null
    const { list, query, stickers, height } = useSuggestionRows(
        suggestion,
        typed,
    )
    const listLayer = useAnimatedStyle(() => ({
        height: listAnchor - lift.get(),
    }))
    const barLayer = useAnimatedStyle(() => ({
        height: barAnchor - lift.get(),
    }))

    return (
        <>
            <Animated.View
                pointerEvents="box-none"
                style={[styles.layer, listLayer]}
            >
                <AutocompleteBox
                    height={commands ? commands.height : height}
                    pin="bottom"
                    style={styles.list}
                >
                    {commands?.node}
                    {!commands && list && (
                        <SuggestionList
                            list={list}
                            query={query}
                            stickers={stickers}
                            onPick={pick}
                            onPickSticker={pickSticker}
                        />
                    )}
                </AutocompleteBox>
            </Animated.View>
            <Animated.View
                pointerEvents="box-none"
                style={[styles.layer, barLayer]}
            >
                {bar && <EmojiBar bar={bar} onPick={pick} />}
            </Animated.View>
        </>
    )
}

const styles = StyleSheet.create(theme => {
    const mobile = theme.modules.mobile
    return {
        // Fills the wrapper from the top of the window down to the anchor; what it holds sits at its bottom.
        layer: {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            justifyContent: 'flex-end',
        },
        // AutocompleteWrapper's autocompleteWrapper, floating variant: the room around the box.
        list: {
            marginHorizontal:
                mobile.CHAT_INPUT_FLOATING_ACCESSORY_MARGIN_HORIZONTAL,
            marginBottom: mobile.CHAT_INPUT_FLOATING_ACCESSORY_MARGIN_BOTTOM,
        },
        // EmojiSuggestionBarSmall's containerSmall: on the right, PX_8 above the card.
        bar: {
            alignSelf: 'flex-end',
            marginRight: mobile.CHAT_INPUT_CONTAINER_HORIZONTAL_PADDING,
            marginBottom: SUGGESTION_BAR_MARGIN,
            height: SUGGESTION_BAR_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.space.PX_8,
            paddingHorizontal: BAR_PADDING,
            borderWidth: BAR_BORDER,
            borderColor: theme.colors.MOBILE_FLOATING_ACCESSORY_BORDER,
            borderRadius: theme.radii.lg,
            backgroundColor: theme.colors.MOBILE_FLOATING_ACCESSORY_BACKGROUND,
            boxShadow: theme.shadows.SHADOW_HIGH,
        },
        barEmoji: { width: BAR_EMOJI_SIZE, height: BAR_EMOJI_SIZE },
    }
})
