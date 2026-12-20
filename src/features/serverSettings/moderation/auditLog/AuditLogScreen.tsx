import { useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { Permission } from '../../../../core/discord/permissions'
import { useSession, useSessionStore } from '../../../../core/react'
import { ActivityIndicator } from '../../../../design/components/ActivityIndicator'
import { SettingsScaffold } from '../../../../design/components/layout/SettingsScaffold'
import { Text } from '../../../../design/components/Text'
import { t } from '../../../../i18n'
import { channelsStore } from '../../../../stores/channels/channels'
import { expressionsStore } from '../../../../stores/expressions'
import { usersStore } from '../../../../stores/users'
import { sessionNameOf } from '../../../names/names'
import { useSettingsGuild } from '../../shared/useSettingsGuild'
import { AuditLogFilters } from './AuditLogFilters'
import { AuditLogRow } from './AuditLogRow'
import { channelLabel } from './changes/context'
import { auditDetails } from './changes/details'
import { targetName } from './changes/names'
import { useAuditLog } from './useAuditLog'
import type { AuditLogEntry, AuditLogFilter } from '../../../../stores/auditLog'
import type { Guild } from '../../../../stores/guilds'
import type { User } from '../../../../stores/users'
import type { AuditLogContext } from './changes/context'

/** What the entries' ids resolve against: the server, and what the loaded pages named. */
function useLogContext(
    guild: Guild,
    users: Record<string, User>,
    named: Record<string, string>,
): AuditLogContext {
    const session = useSession()
    // A snapshot: subscribing would draw the whole log again on every message anywhere.
    const [channels] = useState(
        () => session.get(channelsStore).getState().channels,
    )
    const expressions = useSessionStore(
        expressionsStore,
        state => state.guilds[guild.id],
    )
    const nameOf = sessionNameOf(session, guild.id)
    const expressionNames = Object.fromEntries(
        [...(expressions?.emojis ?? []), ...(expressions?.stickers ?? [])].map(
            item => [item.id, item.name],
        ),
    )
    return {
        guildId: guild.id,
        guildName: guild.name,
        roles: guild.roles,
        channels,
        named: { ...named, ...expressionNames },
        user: id => {
            const user =
                users[id] ?? session.get(usersStore).getState().users[id]
            return user && nameOf(user)
        },
    }
}

/** An entry as its card, with its target's name and its changes in words. */
function Entry({
    entry,
    actor,
    context,
    expanded,
    onToggle,
}: {
    entry: AuditLogEntry
    actor: User | undefined
    context: AuditLogContext
    expanded: boolean
    onToggle: () => void
}) {
    return (
        <AuditLogRow
            guildId={context.guildId}
            entry={entry}
            actor={actor}
            target={targetName(entry, context)}
            channel={
                channelLabel(context, entry.options?.channel_id ?? '') ?? ''
            }
            details={auditDetails(entry, context)}
            expanded={expanded}
            onToggle={onToggle}
        />
    )
}

/** The reference's EmptyState, without its illustration: no entries yet, or none could load. */
function NoLogs({ failed }: { failed: boolean }) {
    return (
        <View style={styles.empty}>
            <Text variant="heading-xs/semibold" color="TEXT_STRONG">
                {t(
                    failed
                        ? 'serverSettings.auditLog.errorTitle'
                        : 'serverSettings.auditLog.emptyTitle',
                )}
            </Text>
            <Text
                variant="body-sm/medium"
                color="TEXT_MUTED"
                style={styles.emptyBody}
            >
                {t(
                    failed
                        ? 'serverSettings.auditLog.errorBody'
                        : 'serverSettings.auditLog.emptyBody',
                )}
            </Text>
        </View>
    )
}

/**
 * GuildSettingsModalAuditLog: the filters, then the entries as cards, one open at a time, the next page loading
 * near the end. Ours: the filters are two select rows over sheets, not a Filter button and a filter screen.
 */
export function AuditLogScreen() {
    const guild = useSettingsGuild(Permission.VIEW_AUDIT_LOG)
    return guild && <AuditLog guild={guild} />
}

function AuditLog({ guild }: { guild: Guild }) {
    const [filter, setFilter] = useState<AuditLogFilter>({
        userId: null,
        action: null,
    })
    const { entries, users, named, loadingMore, failed, loadMore } =
        useAuditLog(guild.id, filter)
    const context = useLogContext(guild, users, named)
    const [expanded, setExpanded] = useState<string | null>(null)
    return (
        <SettingsScaffold
            title={t('serverSettings.auditLog')}
            onEndReached={loadMore}
        >
            <AuditLogFilters
                filter={filter}
                users={Object.values(users)}
                onChange={setFilter}
            />
            {entries === undefined ? (
                <ActivityIndicator />
            ) : entries.length === 0 ? (
                <NoLogs failed={failed} />
            ) : (
                <View style={styles.entries}>
                    {entries.map(entry => (
                        <Entry
                            key={entry.id}
                            entry={entry}
                            actor={users[entry.user_id ?? '']}
                            context={context}
                            expanded={expanded === entry.id}
                            onToggle={() =>
                                setExpanded(open =>
                                    open === entry.id ? null : entry.id,
                                )
                            }
                        />
                    ))}
                </View>
            )}
            {loadingMore && <ActivityIndicator />}
        </SettingsScaffold>
    )
}

const styles = StyleSheet.create(theme => ({
    entries: { gap: theme.space.PX_8 },
    empty: {
        paddingTop: theme.space.PX_32,
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    emptyBody: { textAlign: 'center' },
}))
