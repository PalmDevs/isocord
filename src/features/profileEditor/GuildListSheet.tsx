import { useSessionStore } from '../../core/react'
import { GuildIcon } from '../../design/components/avatars/GuildIcon'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../design/components/sheets/sheetStore'
import {
    TableRadioGroup,
    TableRadioRow,
} from '../../design/components/table/TableControlRows'
import { guildsStore } from '../../stores/guilds'
import { settingsStore } from '../../stores/settings/settingsStore'
import { buildGuildList } from '../servers/guildList'
import type { ReactNode } from 'react'
import type { Guild } from '../../stores/guilds'

const SHEET_KEY = 'edit-profile-guilds'
/** A server icon in a row. */
export const GUILD_ICON_SIZE = 32
/** The radio value of the "none" row. Snowflakes are never empty. */
const NONE = ''

/** Returns the user's servers in the order of the server list, folders opened out. */
export function useOrderedGuilds(): Guild[] {
    const guilds = useSessionStore(guildsStore, state => state.guilds)
    const folders = useSessionStore(settingsStore, state => state.folders)
    return buildGuildList(folders, guilds)
        .flatMap(item =>
            item.type === 'folder' ? item.guildIds : item.guildId,
        )
        .flatMap(id => guilds[id] ?? [])
}

export interface GuildListSheetProps {
    title: string
    guilds: Guild[]
    selectedId: string | null
    /** Adds a first row that selects no server. */
    noneLabel?: string
    noneIcon?: ReactNode
    /** The second line of a server's row, such as its tag. */
    subLabel?: (guild: Guild) => string | undefined
    onSelect: (guildId: string | null) => void
}

/** GuildSelectComponentActionSheet and UserPrimaryGuildListBottomSheet: one server to pick, by radio. */
export function showGuildListSheet(props: GuildListSheetProps) {
    openActionSheet(SHEET_KEY, <GuildListSheet {...props} />)
}

function GuildListSheet({
    title,
    guilds,
    selectedId,
    noneLabel,
    noneIcon,
    subLabel,
    onSelect,
}: GuildListSheetProps) {
    const close = useCloseSheet()
    return (
        <ActionSheet
            scrollable
            header={<BottomSheetTitleHeader title={title} />}
        >
            <TableRadioGroup
                hasIcons
                value={selectedId ?? NONE}
                onChange={value => {
                    close()
                    onSelect(value === NONE ? null : value)
                }}
            >
                {noneLabel !== undefined && (
                    <TableRadioRow
                        value={NONE}
                        label={noneLabel}
                        icon={noneIcon}
                    />
                )}
                {guilds.map(guild => (
                    <TableRadioRow
                        key={guild.id}
                        value={guild.id}
                        label={guild.name}
                        subLabel={subLabel?.(guild)}
                        icon={
                            <GuildIcon guild={guild} size={GUILD_ICON_SIZE} />
                        }
                    />
                ))}
            </TableRadioGroup>
        </ActionSheet>
    )
}
