import { FlashList } from '@shopify/flash-list'
import { Fragment } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { skeletonKeys } from '../../../design/components/skeletonUtils'
import { Text } from '../../../design/components/Text'
import { useScreenRowCount } from '../../search/members/MemberListLoading'
import { MemberPlaceholderRow } from '../../search/members/MemberRow'
import type { FlashListProps } from '@shopify/flash-list'
import type { ReactElement, ReactNode } from 'react'

/** Placeholder rows under the list while more may come. The first page's fill the screen. */
const MORE_ROWS = 3

/** Draws placeholder rows as one card, or the bottom of the card above. One view, so no gap splits them. */
export function MemberPlaceholderCard({
    count,
    start,
}: {
    count: number
    start: boolean
}) {
    return (
        <View>
            {skeletonKeys(count).map((key, index) => (
                <MemberPlaceholderRow
                    key={key}
                    start={start && index === 0}
                    end={index === count - 1}
                />
            ))}
        </View>
    )
}

/**
 * A server settings list of people as the channel's member list: one card of `MemberRow`s, placeholders while
 * loading and while more may come, and the next page asked for near the end. The members page and bans use it.
 */
export function MemberList<T>({
    data,
    keyOf,
    renderRow,
    header,
    empty,
    hasMore = false,
    onEndReached,
    ...list
}: {
    /** Undefined while the first page loads. */
    data: T[] | undefined
    keyOf: (item: T) => string
    renderRow: (item: T, start: boolean, end: boolean) => ReactNode
    header?: ReactElement
    empty: string
    hasMore?: boolean
    onEndReached?: () => void
} & Pick<
    FlashListProps<T>,
    | 'extraData'
    | 'contentContainerStyle'
    | 'onScroll'
    | 'keyboardShouldPersistTaps'
>) {
    const count = data?.length ?? 0
    const loadingRows = useScreenRowCount()
    return (
        <FlashList
            {...list}
            data={data ?? []}
            keyExtractor={keyOf}
            onEndReached={hasMore ? onEndReached : undefined}
            ListHeaderComponent={header}
            ListEmptyComponent={
                data ? (
                    <Text color="TEXT_MUTED" style={styles.empty}>
                        {empty}
                    </Text>
                ) : (
                    <MemberPlaceholderCard count={loadingRows} start />
                )
            }
            ListFooterComponent={
                hasMore && count > 0 ? (
                    <MemberPlaceholderCard count={MORE_ROWS} start={false} />
                ) : undefined
            }
            renderItem={({ item, index }) => (
                <>
                    {renderRow(
                        item,
                        index === 0,
                        index === count - 1 && !hasMore,
                    )}
                </>
            )}
        />
    )
}

/**
 * MemberList's rows without a list of their own, for a page that already scrolls (SettingsScaffold): the rows,
 * placeholders while loading and while more may come, or the empty text. The page asks for more pages.
 */
export function MemberRows<T>({
    data,
    keyOf,
    renderRow,
    empty,
    hasMore = false,
}: {
    /** Undefined while the first page loads. */
    data: T[] | undefined
    keyOf: (item: T) => string
    renderRow: (item: T, start: boolean, end: boolean) => ReactNode
    empty: string
    hasMore?: boolean
}) {
    const loadingRows = useScreenRowCount()
    if (!data) return <MemberPlaceholderCard count={loadingRows} start />
    if (data.length === 0)
        return (
            <Text color="TEXT_MUTED" style={styles.empty}>
                {empty}
            </Text>
        )
    return (
        <View>
            {data.map((item, index) => (
                <Fragment key={keyOf(item)}>
                    {renderRow(
                        item,
                        index === 0,
                        index === data.length - 1 && !hasMore,
                    )}
                </Fragment>
            ))}
            {hasMore && (
                <MemberPlaceholderCard count={MORE_ROWS} start={false} />
            )}
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    empty: { textAlign: 'center', padding: theme.space.PX_16 },
}))
