import { useEffect, useRef, useState } from 'react'
import { ScrollView, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import { AppIcon } from './AppIcon'
import type { ComponentRef } from 'react'
import type { LayoutChangeEvent } from 'react-native'
import type { IconName } from '../../../../design/icons/Icon'
import type { CommandSection } from './sections'

/** ApplicationSectionHeader's APPLICATION_SECTION_HEADER_HEIGHT and its icon. */
export const SECTION_HEADER_HEIGHT = 32
const HEADER_ICON_SIZE = 16
/** ApplicationCommandsCategoriesConstants: the icon, its round node and the margin around the node. */
const RAIL_ICON_SIZE = 24
const RAIL_NODE_SIZE = 32
const RAIL_NODE_MARGIN = 4
/** ApplicationCommandsCategories' container: 4 above and below the nodes. */
const RAIL_PADDING_VERTICAL = 4
/** A rail node not in view, faded. */
const INACTIVE_NODE_OPACITY = 0.5

/** The category rail's height, its top border included. */
export const useRailHeight = (): number =>
    RAIL_NODE_SIZE +
    2 * RAIL_NODE_MARGIN +
    2 * RAIL_PADDING_VERTICAL +
    useUnistyles().theme.modules.mobile
        .CHAT_INPUT_COMMAND_CATEGORIES_BORDER_TOP_WIDTH

/** The icon a section stands for, when it has no application. */
const fallbackOf = (section: CommandSection): IconName =>
    section.kind === 'recent' ? 'ClockIcon' : 'SlashBoxIcon'

/** ApplicationSectionHeader: the section's 16dp icon and its name, pinned while its commands scroll. */
export function SectionHeader({ section }: { section: CommandSection }) {
    const { theme } = useUnistyles()
    return (
        <View
            accessibilityLabel={t('commands.sectionLabel', {
                applicationName: section.name,
            })}
            style={styles.header}
        >
            <AppIcon
                application={section.application}
                size={HEADER_ICON_SIZE}
                radius={theme.radii.sm}
                fallback={fallbackOf(section)}
                fallbackSize="xxs"
            />
            <Text
                variant="heading-xs/medium"
                color="INTERACTIVE_TEXT_DEFAULT"
                lineClamp={1}
            >
                {section.name}
            </Text>
        </View>
    )
}

/** Keeps the lit node centred in the rail as the section in view changes (ApplicationCommandsCategories' scrollToIndex). */
function useFollowSelected(selected: number) {
    const rail = useRef<ComponentRef<typeof ScrollView>>(null)
    const [width, setWidth] = useState(0)
    const step = RAIL_NODE_SIZE + 2 * RAIL_NODE_MARGIN
    useEffect(() => {
        rail.current?.scrollTo({
            x: Math.max(0, selected * step + step / 2 - width / 2),
        })
    }, [selected, step, width])
    return {
        rail,
        onLayout: (event: LayoutChangeEvent) =>
            setWidth(event.nativeEvent.layout.width),
    }
}

/**
 * ApplicationCommandsCategories: a row of the sections' icons under the list. A tap scrolls the list to the section;
 * the one in view is lit, the others faded, and the row scrolls to keep it in view.
 */
export function CategoryRail({
    sections,
    selected,
    onSelect,
}: {
    sections: CommandSection[]
    selected: number
    onSelect: (index: number) => void
}) {
    const { rail, onLayout } = useFollowSelected(selected)
    return (
        <View style={styles.rail}>
            <ScrollView
                ref={rail}
                onLayout={onLayout}
                horizontal
                keyboardShouldPersistTaps="always"
                showsHorizontalScrollIndicator={false}
            >
                {sections.map((section, index) => (
                    <RipplePressable
                        key={section.id}
                        borderless
                        accessibilityRole="button"
                        accessibilityLabel={t(
                            index === selected
                                ? 'commands.categorySelected'
                                : 'commands.category',
                            { applicationName: section.name },
                        )}
                        onPress={() => onSelect(index)}
                        style={styles.node(index === selected)}
                    >
                        <AppIcon
                            application={section.application}
                            size={RAIL_ICON_SIZE}
                            radius={RAIL_ICON_SIZE / 2}
                            fallback={fallbackOf(section)}
                            fallbackSize="xs"
                        />
                    </RipplePressable>
                ))}
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
        height: SECTION_HEADER_HEIGHT,
        paddingHorizontal: theme.space.PX_16,
        backgroundColor: theme.colors.MOBILE_FLOATING_ACCESSORY_BACKGROUND,
    },
    rail: {
        paddingHorizontal: theme.space.PX_8,
        paddingVertical: RAIL_PADDING_VERTICAL,
        borderTopWidth:
            theme.modules.mobile.CHAT_INPUT_COMMAND_CATEGORIES_BORDER_TOP_WIDTH,
        borderTopColor: theme.colors.BORDER_SUBTLE,
        backgroundColor: theme.colors.MOBILE_COMMAND_CATEGORIES_BACKGROUND,
    },
    node: (active: boolean) => ({
        width: RAIL_NODE_SIZE,
        height: RAIL_NODE_SIZE,
        margin: RAIL_NODE_MARGIN,
        borderRadius: RAIL_NODE_SIZE / 2,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: active ? 1 : INACTIVE_NODE_OPACITY,
        backgroundColor: active
            ? theme.colors.BACKGROUND_BASE_LOWER
            : undefined,
    }),
}))
