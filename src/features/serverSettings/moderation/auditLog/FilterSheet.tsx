import { FlashList } from '@shopify/flash-list'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'
import { SearchField } from '../../../../design/components/inputs/SearchField'
import {
    BottomSheet,
    BottomSheetTitleHeader,
} from '../../../../design/components/sheets/Sheet'
import { SheetDrag } from '../../../../design/components/sheets/SheetDrag'
import { useCloseSheet } from '../../../../design/components/sheets/sheetContext'
import { Text } from '../../../../design/components/Text'
import { TableRadioRow } from '../../../../design/components/table/TableControlRows'
import { t } from '../../../../i18n'
import type { ReactNode } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'

/** The sheet's one height, as a share of the window (the list sits in its footer, see RoleMembersSheet). */
const HEIGHT_RATIO = 0.8
/** The drag handle, title and search field above the list, with their gaps. */
const CHROME_HEIGHT = 152

/** A choice of a filter: its radio value, label and icon. */
export interface FilterOption {
    value: string
    label: string
    icon?: ReactNode
}

/**
 * GuildSettingsModalAuditLogFilter as a sheet: a search over the choices, the chosen one first, as
 * createAuditLogFilterUserData sorts them. A choice closes the sheet.
 */
export function FilterSheet({
    title,
    placeholder,
    options,
    value,
    onChange,
}: {
    title: string
    placeholder: string
    options: FilterOption[]
    value: string
    onChange: (value: string) => void
}) {
    const insets = useSafeAreaInsets()
    const { height: windowHeight } = useWindowDimensions()
    const [query, setQuery] = useState('')
    const atTop = useSharedValue(true)
    const needle = query.trim().toLowerCase()
    const shown = options
        .filter(option => option.label.toLowerCase().includes(needle))
        .sort((a, b) => Number(b.value === value) - Number(a.value === value))
    const height = Math.round(windowHeight * HEIGHT_RATIO)
    return (
        <BottomSheet
            scrollable
            startHeight={height}
            maxHeight={height}
            header={
                <View style={styles.header}>
                    <BottomSheetTitleHeader title={title} />
                    <View style={styles.search}>
                        <SearchField
                            placeholder={placeholder}
                            value={query}
                            onChangeText={setQuery}
                        />
                    </View>
                </View>
            }
            footer={
                <View
                    style={[
                        styles.list,
                        { height: height - CHROME_HEIGHT - insets.bottom },
                    ]}
                >
                    <SheetDrag scrollAtTop={atTop} style={styles.fill}>
                        <Options
                            options={shown}
                            value={value}
                            onChange={onChange}
                            onScroll={event =>
                                atTop.set(
                                    event.nativeEvent.contentOffset.y <= 1,
                                )
                            }
                        />
                    </SheetDrag>
                </View>
            }
        />
    )
}

/** The choices as one lazy table of radio rows. */
function Options({
    options,
    value,
    onChange,
    onScroll,
}: {
    options: FilterOption[]
    value: string
    onChange: (value: string) => void
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
}) {
    const close = useCloseSheet()
    return (
        <FlashList
            data={options}
            extraData={value}
            keyExtractor={option => option.value}
            onScroll={onScroll}
            scrollEventThrottle={16}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
            renderItem={({ item, index }) => (
                <TableRadioRow
                    value={item.value}
                    label={item.label}
                    icon={item.icon}
                    start={index === 0}
                    end={index === options.length - 1}
                    legacyCompat_selected={item.value === value}
                    legacyCompat_onPress={() => {
                        onChange(item.value)
                        close()
                    }}
                />
            )}
            ListEmptyComponent={
                <Text color="TEXT_MUTED" style={styles.empty}>
                    {t('serverSettings.auditLog.noResults')}
                </Text>
            }
        />
    )
}

const styles = StyleSheet.create(theme => ({
    header: { gap: theme.space.PX_8 },
    search: { paddingHorizontal: theme.space.PX_16 },
    list: { flexShrink: 1 },
    fill: { flex: 1 },
    content: { paddingHorizontal: theme.space.PX_16 },
    empty: { textAlign: 'center', padding: theme.space.PX_16 },
}))
