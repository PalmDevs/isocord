import * as Clipboard from 'expo-clipboard'
import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../../core/api/rest'
import { Permission } from '../../../core/discord/permissions'
import { isSnowflake } from '../../../core/discord/snowflake'
import { logger } from '../../../core/log'
import { useSession } from '../../../core/react'
import { SearchField } from '../../../design/components/inputs/SearchField'
import { SettingsScaffold } from '../../../design/components/layout/SettingsScaffold'
import { showConfirmModal } from '../../../design/components/modals/showAlert'
import { showToast } from '../../../design/components/overlays/toastStore'
import { showSimpleActionSheet } from '../../../design/components/sheets/showSimpleActionSheet'
import { t } from '../../../i18n'
import {
    BANS_PAGE_SIZE,
    fetchBans,
    searchBans,
    unbanMember,
} from '../../../stores/moderation'
import { useGuildPermissions } from '../../../stores/permissions'
import { sessionNameOf, useNameOf } from '../../names/names'
import { MemberRow } from '../../search/members/MemberRow'
import { MemberRows } from '../members/MemberList'
import { useSettingsGuild } from '../shared/useSettingsGuild'
import type { Session } from '../../../core/session'
import type { GuildBan } from '../../../stores/moderation'

const log = logger('Bans')

/** Wait for the typing to pause before searching. */
const SEARCH_DEBOUNCE_MS = 300

/**
 * The bans of a server, a page at a time as the list nears its end (`loadMore`). `undefined` while the first page
 * loads. `remove` drops one from the list.
 */
function useBans(guildId: string) {
    const session = useSession()
    const [bans, setBans] = useState<GuildBan[]>()
    const [hasMore, setHasMore] = useState(true)
    const loading = useRef(false)
    const load = async (held: GuildBan[]) => {
        if (loading.current) return
        loading.current = true
        try {
            const page = await fetchBans(session, guildId, held.at(-1)?.user.id)
            setBans([...held, ...page])
            setHasMore(page.length === BANS_PAGE_SIZE)
        } catch (error) {
            log.warn('Loading the bans failed', error)
            setBans(held)
            setHasMore(false)
        } finally {
            loading.current = false
        }
    }
    // biome-ignore lint/correctness/useExhaustiveDependencies: the first page, once per server
    useEffect(() => {
        load([])
    }, [session, guildId])
    const remove = (userId: string) =>
        setBans(known => known?.filter(ban => ban.user.id !== userId))
    return {
        bans,
        hasMore,
        loadMore: () => bans && hasMore && load(bans),
        remove,
    }
}

/** searchGuildBans for `query`: by ids when it is ids, else by name. Undefined while searching or not searching. */
function useBanSearch(guildId: string, query: string) {
    const session = useSession()
    const [found, setFound] = useState<GuildBan[]>()
    useEffect(() => {
        setFound(undefined)
        if (!query) return
        let cancelled = false
        const ids = query
            .split(',')
            .map(part => part.trim())
            .filter(isSnowflake)
        const timer = setTimeout(() => {
            searchBans(session, guildId, query, ids).then(
                result => !cancelled && setFound(result),
                error => {
                    log.warn('Searching the bans failed', error)
                    if (!cancelled) setFound([])
                },
            )
        }, SEARCH_DEBOUNCE_MS)
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [session, guildId, query])
    return found
}

/** GuildSettingsModalBans's Unban confirm, then the request. */
function confirmUnban(
    session: Session,
    guildId: string,
    { user }: GuildBan,
    onUnbanned: () => void,
) {
    showConfirmModal({
        key: 'server-settings-unban',
        title: t('serverSettings.bans.unbanTitle'),
        content: t('serverSettings.bans.unbanBody', {
            user: sessionNameOf(session, guildId)(user),
        }),
        confirmText: t('serverSettings.bans.unban'),
        onConfirm: async () => {
            try {
                await unbanMember(session, guildId, user.id)
                onUnbanned()
            } catch (error) {
                log.warn('Unbanning failed', error)
                showToast({
                    variant: 'critical',
                    content:
                        error instanceof ApiError
                            ? t('channelSettings.errorCode', {
                                  code: error.code ?? error.status,
                              })
                            : t('channelSettings.saveError'),
                })
            }
        },
    })
}

/**
 * GuildSettingsModalBans: the bans in the members list's rows, with the reason under the name, and searchGuildBans
 * for the search field. Ours: the list loads as it scrolls (the reference asks for 1000 once), and the sheet's Unban
 * needs Ban Members.
 */
export function BansScreen() {
    const guild = useSettingsGuild(
        Permission.BAN_MEMBERS | Permission.VIEW_AUDIT_LOG,
    )
    return guild && <Bans guildId={guild.id} />
}

function Bans({ guildId }: { guildId: string }) {
    const session = useSession()
    const { bans, hasMore, loadMore, remove } = useBans(guildId)
    const [query, setQuery] = useState('')
    const canUnban =
        (useGuildPermissions(guildId) & Permission.BAN_MEMBERS) !== 0n
    const needle = query.trim()
    const found = useBanSearch(guildId, needle)
    const nameOf = useNameOf(guildId)
    const shown = needle ? found : bans

    const open = (ban: GuildBan) =>
        showSimpleActionSheet({
            key: 'server-settings-ban',
            header: {
                title: nameOf(ban.user),
                subtitle: ban.reason ?? t('serverSettings.bans.noReason'),
            },
            options: [
                ...(canUnban
                    ? [
                          {
                              label: t('serverSettings.bans.unban'),
                              icon: 'LockUnlockedIcon' as const,
                              onPress: () =>
                                  confirmUnban(session, guildId, ban, () =>
                                      remove(ban.user.id),
                                  ),
                          },
                      ]
                    : []),
                {
                    label: t('serverSettings.bans.copyId'),
                    icon: 'CopyIcon',
                    onPress: () => {
                        Clipboard.setStringAsync(ban.user.id).catch(error =>
                            log.warn('Copying the id failed', error),
                        )
                        showToast({ content: t('chat.actions.copiedId') })
                    },
                },
            ],
        })

    return (
        <SettingsScaffold
            title={t('serverSettings.bans')}
            onEndReached={needle ? undefined : loadMore}
        >
            <SearchField
                size="md"
                value={query}
                onChangeText={setQuery}
                placeholder={t('serverSettings.bans.search')}
                accessibilityLabel={t('serverSettings.bans.search')}
            />
            <MemberRows
                data={shown}
                keyOf={ban => ban.user.id}
                hasMore={!needle && hasMore}
                empty={t(
                    needle
                        ? 'serverSettings.bans.noResults'
                        : 'serverSettings.bans.empty',
                )}
                renderRow={(ban, start, end) => (
                    <MemberRow
                        userId={ban.user.id}
                        guildId={guildId}
                        start={start}
                        end={end}
                        subLabel={
                            ban.reason ?? t('serverSettings.bans.noReason')
                        }
                        onPress={() => open(ban)}
                    />
                )}
            />
        </SettingsScaffold>
    )
}
