import { createStore } from 'zustand/vanilla'
import { EMPTY_FILTERS } from './filters'
import type { StoreApi } from 'zustand/vanilla'
import type { MemberFilters } from './filters'

export interface FilterState {
    filters: MemberFilters
    update: (change: Partial<MemberFilters>) => void
    /** Clears every filter but the text and sort. */
    clear: () => void
}

export type FilterStore = StoreApi<FilterState>

/** The filters of one members page, shared with the sheets that edit them so the list updates under them. */
export const createFilterStore = (): FilterStore =>
    createStore<FilterState>(set => ({
        filters: EMPTY_FILTERS,
        update: change =>
            set(state => ({ filters: { ...state.filters, ...change } })),
        clear: () =>
            set(state => ({
                filters: {
                    ...EMPTY_FILTERS,
                    text: state.filters.text,
                    sort: state.filters.sort,
                },
            })),
    }))
