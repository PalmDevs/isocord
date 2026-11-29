import { useEffect } from 'react'
import { View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { StyleSheet } from 'react-native-unistyles'
import { SheetDrag } from '../../../design/components/sheets/SheetDrag'
import NativeGifGrid from '../../../native/GifGridViewNativeComponent'
import { useChatTheme } from '../../chat/rows/rowEncoder'
import type { ReactNode } from 'react'

/**
 * A tile of `IsocordGifGridView`, the contract shared with GifTiles.kt (GifTile). A GIF is laid out at
 * `width` / `height`; a category is a fixed-height tile with `label` over its image. An empty `src` is a
 * placeholder. `label` is read out.
 */
export interface GifTile {
    key: string
    src: string
    width?: number
    height?: number
    label: string
    category?: boolean
    /** `gifGrid.iconTrending` or `iconFavorites`, before a category's name. */
    icon?: string
    /** Drawn in the bottom corner: the provider, when several are chosen. */
    badge?: string
}

export interface GifGridProps {
    /** The tiles, already serialized, so the grid gets them again only when they change. */
    tiles: string
    /** Pauses animated GIFs while the grid is hidden. */
    paused?: boolean
    /** Shown over the grid, which is then empty (no results). */
    empty?: ReactNode
    bottomPadding?: number
    onPressItem: (key: string, flightId: string) => void
    onLongPressItem: (key: string) => void
}

/**
 * The native GIF grid (GIFPickerResultsList, GIFPickerCategoriesPage). The sheet it is in drags from it while
 * it is scrolled to its top.
 */
export function GifGrid({
    tiles,
    paused = false,
    empty,
    bottomPadding,
    onPressItem,
    onLongPressItem,
}: GifGridProps) {
    const themeJson = useChatTheme()
    const atTop = useSharedValue(true)
    const shown = empty == null
    // Nothing to scroll: the sheet drags from anywhere again.
    useEffect(() => {
        if (!shown) atTop.set(true)
    }, [shown, atTop])

    return (
        <SheetDrag scrollAtTop={atTop} style={styles.fill}>
            {/* Stays mounted under `empty`, as in ExpressionGrid. */}
            <NativeGifGrid
                style={styles.fill}
                tiles={tiles}
                theme={themeJson}
                paused={paused}
                bottomPadding={bottomPadding}
                onPressItem={e =>
                    onPressItem(e.nativeEvent.key, e.nativeEvent.flightId)
                }
                onLongPressItem={e => onLongPressItem(e.nativeEvent.key)}
                onAtTop={e => atTop.set(e.nativeEvent.atTop)}
            />
            {!shown && <View style={styles.empty}>{empty}</View>}
        </SheetDrag>
    )
}

const styles = StyleSheet.create({
    fill: { flex: 1 },
    empty: { ...StyleSheet.absoluteFillObject },
})
