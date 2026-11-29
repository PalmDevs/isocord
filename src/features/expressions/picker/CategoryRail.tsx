import { memo, useEffect, useRef } from 'react'
import { ScrollView, useWindowDimensions, View } from 'react-native'
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller'
import Animated, { useAnimatedStyle } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'
import { useSessionStore } from '../../../core/react'
import { GuildIcon } from '../../../design/components/avatars/GuildIcon'
import { RipplePressable } from '../../../design/components/buttons/RipplePressable'
import { Emoji } from '../../../design/components/Emoji'
import { Icon } from '../../../design/icons/Icon'
import { guildsStore } from '../../../stores/guilds'
import { useComposerInternals, usePanelSheet } from '../../chat/composer'
import { twemojiUrl } from './emojiImage'
import { RAIL_HEIGHT } from './railHeight'
import type { ComponentRef } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { AnimatedStyle } from 'react-native-reanimated'
import type { IconName } from '../../../design/icons/Icon'
import type { PanelSheet } from '../../chat/composer/sheet/usePanelSheet'

const ITEM_WIDTH = 36
const PADDING = 8

/** A category the rail jumps to: drawn as a server's icon, an icon, an emoji or an image, in that order. */
export interface RailSection {
    key: string
    title: string
    guildId?: string
    railIcon?: IconName
    railEmoji?: string
    railImage?: string
}

interface CategoryRailProps {
    sections: RailSection[]
    active: number
    onPress: (index: number) => void
}

/**
 * The category strip under a picker grid. Inside a composer sheet, it follows the sheet drag and the IME
 * with transforms only, so keyboard animations never resize the grid. Outside a sheet, its bottom inset shrinks with the keyboard.
 */
export function CategoryRail(props: CategoryRailProps) {
    const sheet = usePanelSheet()
    return sheet ? (
        <SheetCategoryRail {...props} sheet={sheet} />
    ) : (
        <KeyboardCategoryRail {...props} />
    )
}

function SheetCategoryRail({
    sheet,
    ...props
}: CategoryRailProps & { sheet: PanelSheet }) {
    const { bottom } = useSafeAreaInsets()
    const { active } = useComposerInternals()
    const keyboard = useReanimatedKeyboardAnimation()
    const { height, closingFrom, min, max } = sheet

    const sticky = useAnimatedStyle(() => {
        // Rides on the IME of the panel's search. Its system bar inset goes behind the IME.
        const lift = active ? Math.max(0, -keyboard.height.get() - bottom) : 0
        if (max === 0 || closingFrom.get() > 0)
            return { transform: [{ translateY: -lift }] }
        const current = height.get()
        // The content is `max` tall once the sheet leaves its resting height (see KeyboardArea's SheetFrame).
        const content = current > min + 1 ? max : min
        const shown = Math.min(max, Math.max(min, current))
        return { transform: [{ translateY: shown - content - lift }] }
    })

    return (
        <CategoryRailBar
            {...props}
            style={[
                { height: RAIL_HEIGHT + bottom, paddingBottom: bottom },
                sticky,
            ]}
        />
    )
}

function KeyboardCategoryRail(props: CategoryRailProps) {
    const { bottom } = useSafeAreaInsets()
    const { height: windowHeight } = useWindowDimensions()
    const keyboard = useReanimatedKeyboardAnimation()

    const sticky = useAnimatedStyle(() => {
        // The keyboard sits over the system bar, so the rail on top of it (a sheet the keyboard lifts) needs no inset.
        const inset = bottom * (1 - keyboard.progress.get())
        return { height: RAIL_HEIGHT + inset, paddingBottom: inset }
    })

    return (
        <CategoryRailBar {...props} style={sticky} bleedHeight={windowHeight} />
    )
}

function CategoryRailBar({
    sections,
    active,
    onPress,
    style,
    bleedHeight,
}: CategoryRailProps & {
    style: StyleProp<AnimatedStyle<ViewStyle>>
    bleedHeight?: number
}) {
    const ref = useRef<ComponentRef<typeof ScrollView>>(null)
    const view = useRef({ x: 0, width: 0 })
    useEffect(() => {
        const { x, width } = view.current
        if (width === 0) return
        const start = PADDING + active * ITEM_WIDTH
        const end = start + ITEM_WIDTH
        if (start >= x && end <= x + width) return
        ref.current?.scrollTo({
            x: Math.max(0, start - (width - ITEM_WIDTH) / 2),
            animated: true,
        })
    }, [active])

    return (
        <Animated.View style={[styles.rail, style]}>
            <ScrollView
                ref={ref}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                onLayout={event => {
                    view.current.width = event.nativeEvent.layout.width
                }}
                onScroll={event => {
                    view.current.x = event.nativeEvent.contentOffset.x
                }}
                scrollEventThrottle={32}
            >
                {sections.map((section, index) => (
                    <RailItem
                        key={section.key}
                        section={section}
                        index={index}
                        active={index === active}
                        onPress={onPress}
                    />
                ))}
            </ScrollView>
            {/* Extends past the rail's bottom so Sheet.tsx's predictive-back clip never exposes the sheet behind it. */}
            {bleedHeight !== undefined && (
                <View
                    pointerEvents="none"
                    style={[styles.bleed, { height: bleedHeight }]}
                />
            )}
        </Animated.View>
    )
}

/** One category button; only the one that becomes or stops being active is drawn again as the list scrolls. */
const RailItem = memo(function RailItem({
    section,
    index,
    active,
    onPress,
}: {
    section: RailSection
    index: number
    active: boolean
    onPress: (index: number) => void
}) {
    return (
        <RipplePressable
            style={[styles.item, active && styles.active]}
            onPress={() => onPress(index)}
            accessibilityRole="button"
            accessibilityLabel={section.title}
        >
            <RailIcon section={section} />
        </RipplePressable>
    )
})

function RailIcon({ section }: { section: RailSection }) {
    const guild = useSessionStore(guildsStore, state =>
        section.guildId ? state.guilds[section.guildId] : undefined,
    )
    if (guild)
        return (
            <GuildIcon
                guild={{ id: guild.id, name: guild.name, icon: guild.icon }}
                size={24}
                radius={12}
            />
        )
    if (section.railIcon) return <Icon name={section.railIcon} size="sm" />
    const url =
        section.railImage ??
        (section.railEmoji ? twemojiUrl(section.railEmoji) : undefined)
    return <Emoji source={url} style={styles.image} />
}

const styles = StyleSheet.create(theme => ({
    rail: {
        borderTopWidth: 1,
        borderTopColor: theme.colors.BORDER_SUBTLE,
        backgroundColor: theme.colors.MOBILE_KEYBOARD_PANEL_BACKGROUND,
    },
    bleed: {
        position: 'absolute',
        top: '100%',
        left: 0,
        right: 0,
        backgroundColor: theme.colors.MOBILE_KEYBOARD_PANEL_BACKGROUND,
    },
    content: { paddingHorizontal: PADDING, alignItems: 'center' },
    item: {
        width: ITEM_WIDTH,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    active: { backgroundColor: theme.colors.BACKGROUND_MOD_NORMAL },
    image: { width: 22, height: 22 },
}))
