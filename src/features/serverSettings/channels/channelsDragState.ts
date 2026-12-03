import { create } from 'zustand'
import type { ListDrag } from '../shared/listDrag'
import type { ChannelSettingsRow } from './channelsOrder'

/** The height of every row of the channels list, which the drag lays out against. */
export const CHANNEL_ROW_HEIGHT = 56

/** The drag on: the row picked up, and the rows drawn meanwhile (a held category's channels go with it). */
export interface ChannelDrag extends ListDrag {
    rowId: string
    shown: ChannelSettingsRow[]
}

export const useChannelDrag = create<ChannelDrag | null>(() => null)
