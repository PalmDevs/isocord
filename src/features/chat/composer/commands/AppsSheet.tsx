import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet, useUnistyles } from 'react-native-unistyles'
import { useSession, useSessionStore } from '../../../../core/react'
import { ActivityIndicator } from '../../../../design/components/ActivityIndicator'
import { SearchField } from '../../../../design/components/inputs/SearchField'
import {
    ActionSheet,
    BottomSheetTitleHeader,
} from '../../../../design/components/sheets/Sheet'
import {
    hideActionSheet,
    openActionSheet,
} from '../../../../design/components/sheets/sheetStore'
import { TableRow } from '../../../../design/components/table/TableRow'
import { TableRowGroup } from '../../../../design/components/table/TableRowGroup'
import { Icon } from '../../../../design/icons/Icon'
import { t } from '../../../../i18n'
import { frecencyStore, loadFrecency } from '../../../../stores/frecency'
import { AppIcon } from './AppIcon'
import { fetchChannelCommands, queryCommands } from './catalog'
import { runContextCommand } from './execute'
import { commandSections } from './sections'
import type { Command } from './catalog'

const SHEET_KEY = 'context-menu-commands'
/** ContextMenuCommandItem's commandIcon. */
const COMMAND_ICON_SIZE = 32
/** ApplicationSectionHeader's icon, before an application's name. */
const TITLE_ICON_SIZE = 16

/**
 * The Apps menu of a message or a user (navigateToContextMenuCommands): the message or user commands the channel
 * offers, run on `targetId`. A sheet where the reference opens a screen with a page per application: the
 * applications are groups of one sheet here.
 */
export function openContextCommands(
    channelId: string,
    type: number,
    targetId: string,
): void {
    openActionSheet(
        SHEET_KEY,
        <AppsSheet channelId={channelId} type={type} targetId={targetId} />,
    )
}

/** The channel's commands of `type`, fetched as the sheet opens. Null while they load. */
function useContextCommands(channelId: string, type: number) {
    const session = useSession()
    const [commands, setCommands] = useState<Command[] | null>(null)
    useEffect(() => {
        let live = true
        loadFrecency(session).catch(() => {})
        void fetchChannelCommands(session, channelId, type).then(found => {
            if (live) setCommands(found)
        })
        return () => {
            live = false
        }
    }, [session, channelId, type])
    return commands
}

function AppsSheet({
    channelId,
    type,
    targetId,
}: {
    channelId: string
    type: number
    targetId: string
}) {
    const session = useSession()
    const commands = useContextCommands(channelId, type)
    const [query, setQuery] = useState('')
    const run = (command: Command) => {
        hideActionSheet(SHEET_KEY)
        void runContextCommand(session, channelId, command, targetId)
    }
    return (
        <ActionSheet
            scrollable
            keyboardShouldPersistTaps="handled"
            header={
                <View style={styles.header}>
                    <BottomSheetTitleHeader title={t('commands.apps')} />
                    <SearchField
                        placeholder={t('commands.searchCommands')}
                        value={query}
                        onChangeText={setQuery}
                    />
                </View>
            }
        >
            {commands === null ? (
                <ActivityIndicator size="large" style={styles.loading} />
            ) : (
                <CommandGroups
                    commands={commands}
                    query={query.trim()}
                    onRun={run}
                />
            )}
        </ActionSheet>
    )
}

/**
 * ContextMenuCommandRootScreen's list: Frequently Used Commands, then a group per application under its icon and
 * name. A search lists its matches as one group.
 */
function CommandGroups({
    commands,
    query,
    onRun,
}: {
    commands: Command[]
    query: string
    onRun: (command: Command) => void
}) {
    const history = useSessionStore(frecencyStore, state => state.commands)
    const row = (command: Command, showIcon: boolean) => (
        <CommandItem
            key={command.key}
            command={command}
            showIcon={showIcon}
            onPress={() => onRun(command)}
        />
    )
    const found = query === '' ? commands : queryCommands(commands, query)
    if (query !== '' || found.length === 0)
        return (
            <TableRowGroup hasIcons>
                {found.map(command => row(command, true))}
                {found.length === 0 && (
                    // ContextMenuCommandEmptyItem.
                    <TableRow label={t('commands.noneAvailable')} />
                )}
            </TableRowGroup>
        )
    return commandSections(
        commands,
        history,
        t('commands.frequentlyUsedCommands'),
    ).map(({ section, commands: inSection }) => {
        const recent = section.kind === 'recent'
        return (
            <TableRowGroup
                key={section.id}
                title={section.name}
                titleIcon={
                    recent ? undefined : (
                        <AppIcon
                            application={section.application}
                            size={TITLE_ICON_SIZE}
                            radius={TITLE_ICON_SIZE / 2}
                            fallback="SlashBoxIcon"
                            fallbackSize="xxs"
                        />
                    )
                }
                hasIcons={recent}
            >
                {inSection.map(command => row(command, recent))}
            </TableRowGroup>
        )
    })
}

/**
 * ContextMenuCommandItem: the command's name with the send icon at the end. The application's icon leads it where
 * no group title names the application.
 */
function CommandItem({
    command,
    showIcon,
    onPress,
}: {
    command: Command
    showIcon: boolean
    onPress: () => void
}) {
    const { theme } = useUnistyles()
    return (
        <TableRow
            label={command.name}
            accessibilityLabel={t('commands.fromApplication', {
                commandName: command.name,
                applicationName: command.application?.name ?? '',
            })}
            icon={
                showIcon ? (
                    <AppIcon
                        application={command.application}
                        size={COMMAND_ICON_SIZE}
                        radius={theme.radii.lg}
                        fallback="SlashBoxIcon"
                        fallbackSize="md"
                    />
                ) : undefined
            }
            trailing={<Icon name="SendMessageIcon" />}
            onPress={onPress}
        />
    )
}

const styles = StyleSheet.create(theme => ({
    header: { gap: theme.space.PX_12, paddingHorizontal: theme.space.PX_16 },
    loading: { marginVertical: theme.space.PX_24 },
}))
