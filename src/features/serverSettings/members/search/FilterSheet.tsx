import { useStore } from 'zustand'
import { Button } from '../../../../design/components/buttons/Button'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../../design/components/sheets/Sheet'
import { t } from '../../../../i18n'
import type { ReactNode } from 'react'
import type { FilterStore } from './filterStore'
import type { MemberFilters } from './filters'

/** Reads the filters of a page's store in a sheet, so the sheet follows its own changes. */
export const useFilters = (store: FilterStore): MemberFilters =>
    useStore(store, state => state.filters)

/**
 * The sheet of one filter: a title, a Clear when it is set, and the picker. Changes apply at once, as the forum's
 * filter sheet, so the list updates under it.
 */
export function FilterSheet({
    title,
    onClear,
    children,
}: {
    title: string
    /** Left out while the filter is not set. */
    onClear?: () => void
    children: ReactNode
}) {
    return (
        <ActionSheet
            scrollable
            header={
                <BottomSheetTitleHeader
                    title={title}
                    leading={
                        onClear && (
                            <Button
                                variant="tertiary"
                                size="sm"
                                text={t('forum.filter.clear')}
                                onPress={onClear}
                            />
                        )
                    }
                />
            }
        >
            {children}
        </ActionSheet>
    )
}
