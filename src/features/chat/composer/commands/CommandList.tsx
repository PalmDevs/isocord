import { FlashList } from '@shopify/flash-list'
import { useRef, useState } from 'react'
import { PixelRatio, View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession } from '../../../../core/react'
import { RipplePressable } from '../../../../design/components/buttons/RipplePressable'
import { Text } from '../../../../design/components/Text'
import { emojiText } from '../../../expressions/picker/emojiImage'
import { recordEmojiUsage } from '../../../expressions/usage'
import { useComposer } from '../state/useComposer'
import {
    ItemContent,
    MAX_VISIBLE_ROWS,
    ROW_HEIGHT,
    replacementText,
} from '../suggestions/SuggestionList'
import { CommandRowContent } from './CommandRow'
import {
    CategoryRail,
    SECTION_HEADER_HEIGHT,
    SectionHeader,
    useRailHeight,
} from './CommandSections'
import { useStartCommand } from './commandRows'
import { pickOption, replaceInField, showOption } from './commandStore'
import type { FlashListRef } from '@shopify/flash-list'
import type { ReactNode, RefObject } from 'react'
import type { Item } from '../suggestions/search'
import type { CommandRow } from './commandRows'
import type { PickedValue } from './commandStore'

/** The picked value an autocomplete item stands for. */
function pickedOf(item: Item): PickedValue | null {
    switch (item.kind) {
        case 'user':
            return { kind: 'user', id: item.user.id, name: item.name }
        case 'role':
            return {
                kind: 'role',
                id: item.id,
                name: item.name,
                color: item.color,
            }
        case 'channel':
            return {
                kind: 'channel',
                id: item.channel.id,
                name: item.channel.name ?? '',
            }
        default:
            return null
    }
}

/** A row's name, and its description muted on the right, as the options list of the design shows them. */
function NamedRow({
    name,
    description,
}: {
    name: string
    description: string
}) {
    return (
        <>
            <Text variant="text-md/medium" lineClamp={1} style={styles.name}>
                {name}
            </Text>
            <Text
                variant="text-sm/medium"
                color="TEXT_MUTED"
                lineClamp={1}
                style={styles.description}
            >
                {description}
            </Text>
        </>
    )
}

function RowContent({ row }: { row: CommandRow }): ReactNode {
    switch (row.kind) {
        case 'command':
            return (
                <CommandRowContent
                    command={row.command}
                    showIcon={row.showIcon}
                />
            )
        case 'option':
            return (
                <NamedRow
                    name={row.option.name}
                    description={row.option.description}
                />
            )
        case 'item':
            return <ItemContent item={row.item} />
        case 'choice':
            return (
                <Text variant="text-md/medium" lineClamp={1}>
                    {row.choice.name_localized ?? row.choice.name}
                </Text>
            )
        default:
            return null
    }
}

/** The height of a section title: a scaled line of text and its padding. */
function useHeaderHeight(): number {
    const { theme } = useUnistyles()
    return (
        theme.text['text-sm/semibold'].lineHeight * PixelRatio.getFontScale() +
        2 * theme.space.PX_8
    )
}

/** Where each row starts in the list, and the list's whole height. */
function useRowOffsets(rows: CommandRow[]): {
    offsets: number[]
    total: number
} {
    const header = useHeaderHeight()
    const offsets: number[] = []
    let total = 0
    for (const row of rows) {
        offsets.push(total)
        total +=
            row.kind === 'header'
                ? header
                : row.kind === 'section'
                  ? SECTION_HEADER_HEIGHT
                  : ROW_HEIGHT
    }
    return { offsets, total }
}

/** The sections of the rows, each with its row index, for the category rail. */
const sectionsOf = (rows: CommandRow[]) =>
    rows.flatMap((row, index) =>
        row.kind === 'section' ? [{ section: row.section, index }] : [],
    )

/** The category rail shows for more than one section. */
const hasRail = (rows: CommandRow[]) => sectionsOf(rows).length > 1

/** The height the list takes on screen: up to five rows (the rest scroll), and the category rail. */
export function useCommandListHeight(rows: CommandRow[]): number {
    const { total } = useRowOffsets(rows)
    const rail = useRailHeight()
    return (
        Math.min(total, MAX_VISIBLE_ROWS * ROW_HEIGHT) +
        (hasRail(rows) ? rail : 0)
    )
}

/** The row for one entry of the list. */
function ListRow({
    row,
    onPress,
}: {
    row: CommandRow
    onPress: (row: CommandRow) => void
}) {
    switch (row.kind) {
        case 'section':
            return <SectionHeader section={row.section} />
        case 'header':
            return (
                <View style={styles.header}>
                    <Text
                        variant="text-sm/semibold"
                        color="TEXT_MUTED"
                        lineClamp={1}
                    >
                        {row.title}
                    </Text>
                </View>
            )
        case 'note':
            return (
                <View style={styles.row}>
                    <Text variant="text-md/medium" color="TEXT_MUTED">
                        {row.text}
                    </Text>
                </View>
            )
        default:
            return (
                <RipplePressable
                    onPress={() => onPress(row)}
                    style={styles.row}
                >
                    <RowContent row={row} />
                </RipplePressable>
            )
    }
}

/** Presses on the list's rows: start a command, add an option, or pick a value. */
function useRowPress(): (row: CommandRow) => void {
    const session = useSession()
    const { channelId } = useComposer()
    const start = useStartCommand()
    return row => {
        switch (row.kind) {
            case 'command':
                return start(row.command)
            case 'option':
                // An attachment's file panel shows as it takes the focus.
                showOption(session, channelId, row.option.name)
                return
            case 'item': {
                if (row.item.kind === 'emoji' && row.range) {
                    recordEmojiUsage(session, row.item.emoji)
                    // As the message field does: a custom emoji stays `:name:` until sent (payload.ts parses it).
                    replaceInField(
                        session,
                        channelId,
                        row.option,
                        row.range,
                        `${emojiText(row.item.emoji)} `,
                    )
                    return
                }
                // A mention typed in a text option: written as the message field writes it, made markup when sent.
                if (row.range) {
                    replaceInField(
                        session,
                        channelId,
                        row.option,
                        row.range,
                        replacementText(row.item),
                    )
                    return
                }
                const picked = pickedOf(row.item)
                if (picked) pickOption(session, channelId, row.option, picked)
                return
            }
            case 'choice':
                return pickOption(session, channelId, row.option, {
                    kind: 'choice',
                    name: row.choice.name_localized ?? row.choice.name,
                    value: row.choice.value,
                })
        }
    }
}

/**
 * The section in view and the rail's jumps. A jump scrolls at once: the scroll it causes is not followed, so a short
 * last section, which cannot reach the top, stays selected.
 */
function useRailSelection(
    sections: Array<{ index: number }>,
    offsets: number[],
    maxScroll: number,
    list: RefObject<FlashListRef<CommandRow> | null>,
) {
    const [selected, setSelected] = useState(0)
    const scrollY = useRef(0)
    const jumping = useRef(false)
    // The section in view: the last whose header has reached the top.
    const follow = (y: number) => {
        scrollY.current = y
        if (jumping.current) {
            jumping.current = false
            return
        }
        let index = 0
        sections.forEach(({ index: row }, at) => {
            if ((offsets[row] ?? 0) <= y + 1) index = at
        })
        setSelected(index)
    }
    const jump = (index: number) => {
        const target = Math.min(
            offsets[sections[index]?.index ?? 0] ?? 0,
            maxScroll,
        )
        jumping.current = target !== scrollY.current
        list.current?.scrollToOffset({ offset: target, animated: false })
        setSelected(index)
    }
    return { selected, follow, jump }
}

/**
 * The command autocomplete: the commands matching what follows a typed slash, or while a command is filled in, its
 * options to add or what its focused field suggests. A departure from the reference's carousel of options: a list,
 * with the required options first. Virtualized: a bare slash lists every command of the channel.
 */
export function CommandList({ rows }: { rows: CommandRow[] }) {
    const press = useRowPress()
    const list = useRef<FlashListRef<CommandRow>>(null)
    const { offsets, total } = useRowOffsets(rows)
    const height = Math.min(total, MAX_VISIBLE_ROWS * ROW_HEIGHT)
    const sections = sectionsOf(rows)
    const { selected, follow, jump } = useRailSelection(
        sections,
        offsets,
        total - height,
        list,
    )
    return (
        <>
            <View style={{ height }}>
                <FlashList
                    ref={list}
                    data={rows}
                    keyExtractor={row => row.key}
                    getItemType={row => row.kind}
                    renderItem={({ item }) => (
                        <ListRow row={item} onPress={press} />
                    )}
                    keyboardShouldPersistTaps="always"
                    stickyHeaderIndices={sections.map(({ index }) => index)}
                    scrollEventThrottle={16}
                    onScroll={event =>
                        follow(event.nativeEvent.contentOffset.y)
                    }
                />
            </View>
            {hasRail(rows) && (
                <CategoryRail
                    sections={sections.map(({ section }) => section)}
                    selected={selected}
                    onSelect={jump}
                />
            )}
        </>
    )
}

const styles = StyleSheet.create(theme => ({
    header: {
        paddingHorizontal: theme.space.PX_16,
        paddingVertical: theme.space.PX_8,
    },
    row: {
        height: ROW_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_10,
        paddingHorizontal: theme.space.PX_16,
    },
    name: { flexShrink: 0, maxWidth: '60%' },
    description: { flex: 1, textAlign: 'right' },
}))
