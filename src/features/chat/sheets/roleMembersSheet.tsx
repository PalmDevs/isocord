import { FlashList } from '@shopify/flash-list'
import { useEffect, useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import { useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { StyleSheet } from 'react-native-unistyles'
import { useShallow } from 'zustand/react/shallow'
import { Endpoint } from '../../../core/api/paths'
import { useSession, useSessionStore } from '../../../core/react'
import { BottomSheet } from '../../../design/components/sheets/Sheet'
import { SheetDrag } from '../../../design/components/sheets/SheetDrag'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import { Text } from '../../../design/components/Text'
import { TableRow } from '../../../design/components/table/TableRow'
import { t } from '../../../i18n'
import { channelsStore, isThread } from '../../../stores/channels/channels'
import { guildsStore } from '../../../stores/guilds'
import { membersStore, requestMembers } from '../../../stores/members'
import { usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { GuildMemberList } from '../../search/members/GuildMemberList'
import { MemberListLoading } from '../../search/members/MemberListLoading'
import { MemberPlaceholders } from '../../search/members/MemberPlaceholders'
import { MEMBER_AVATAR_SIZE, MemberRow } from '../../search/members/MemberRow'
import { hexColor } from '../color'
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native'
import type { Session } from '../../../core/session'

/** The sheet's one height, as a share of the window (the list sits in its footer, see ReactionsSheet). */
const HEIGHT_RATIO = 0.65
/** The drag handle's area and the gap under the header, which BottomSheet lays out itself. */
const HANDLE_AREA = 28
const HEADER_GAP = 16
/** The role's name with the padding around it. */
const HEADER_HEIGHT = 36
/** Bottom padding BottomSheet gives a footer: the larger of the inset and 16, plus 4. */
const MIN_BOTTOM_PADDING = 16
const FOOTER_PADDING = 4

interface RoleMembersProps {
    guildId: string
    roleId: string
    /** The chat the mention was tapped in: @everyone lists that channel's member list. */
    channelId?: string
}

/**
 * A tapped role mention (RoleMembersActionSheet): the members of the role. Like the reference, a role we do not
 * know opens nothing (its mention has no role id there, only a developer-mode alert).
 */
export function openRoleMembers(
    session: Session,
    { guildId, roleId, channelId }: RoleMembersProps,
): void {
    if (!session.get(guildsStore).getState().guilds[guildId]?.roles[roleId])
        return
    openActionSheet(
        'role-members',
        <RoleMembersSheet
            guildId={guildId}
            roleId={roleId}
            channelId={channelId}
        />,
        { stackingBehavior: 'stack' },
    )
}

function RoleMembersSheet({ guildId, roleId, channelId }: RoleMembersProps) {
    const insets = useSafeAreaInsets()
    const { height: windowHeight } = useWindowDimensions()
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const role = guild?.roles[roleId]
    const color = role?.colors?.primary_color || role?.color
    const count = useRoleMemberCount(guildId, roleId)
    const atTop = useSharedValue(true)
    const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        atTop.set(event.nativeEvent.contentOffset.y <= 1)
    }
    const height = Math.round(windowHeight * HEIGHT_RATIO)
    const listHeight =
        height -
        HANDLE_AREA -
        HEADER_GAP -
        HEADER_HEIGHT -
        Math.max(insets.bottom, MIN_BOTTOM_PADDING) -
        FOOTER_PADDING

    return (
        <BottomSheet
            scrollable
            startHeight={height}
            maxHeight={height}
            header={
                <View style={styles.header}>
                    {color ? (
                        <View
                            style={[
                                styles.dot,
                                { backgroundColor: hexColor(color) },
                            ]}
                        />
                    ) : null}
                    <Text
                        variant="body-sm/semibold"
                        color="MOBILE_TEXT_HEADING_PRIMARY"
                        lineClamp={1}
                        style={styles.headerText}
                    >
                        {role?.name ?? ''}
                    </Text>
                    {count != null ? (
                        <Text variant="body-sm/medium" color="TEXT_MUTED">
                            {count}
                        </Text>
                    ) : null}
                </View>
            }
            footer={
                <View style={{ height: listHeight }}>
                    <SheetDrag scrollAtTop={atTop} style={styles.fill}>
                        {roleId !== guildId ? (
                            <RoleMembers
                                guildId={guildId}
                                roleId={roleId}
                                count={count}
                                onScroll={onScroll}
                            />
                        ) : channelId ? (
                            <EveryoneMembers
                                guildId={guildId}
                                channelId={channelId}
                                onScroll={onScroll}
                            />
                        ) : (
                            <MemberListLoading />
                        )}
                    </SheetDrag>
                </View>
            }
        />
    )
}

interface MembersProps {
    guildId: string
    onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
}

/** @everyone: the channel's lazy member list. A thread's members are its own, so its channel's list stands in. */
function EveryoneMembers({
    guildId,
    channelId,
    onScroll,
}: MembersProps & { channelId: string }) {
    const listChannelId = useSessionStore(channelsStore, state => {
        const channel = state.channels[channelId]
        return (channel && isThread(channel) && channel.parent_id) || channelId
    })
    return (
        <GuildMemberList
            guildId={guildId}
            channelId={listChannelId}
            active
            onScroll={onScroll}
        />
    )
}

/**
 * The members of a role: the ones in the member store with the role, by name. The ids come from
 * GET /guilds/{id}/roles/{role}/member-ids and the members we do not have yet are requested from the gateway
 * (REQUEST_GUILD_MEMBERS with user_ids), so rows appear as GUILD_MEMBERS_CHUNK answers.
 */
function RoleMembers({
    guildId,
    roleId,
    count,
    onScroll,
}: MembersProps & { roleId: string; count?: number }) {
    const session = useSession()
    const guild = useSessionStore(guildsStore, state => state.guilds[guildId])
    const members = useSessionStore(
        membersStore,
        state => state.members[guildId],
    )
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let cancelled = false
        session.rest
            .get<string[]>(Endpoint.roleMemberIds(guildId, roleId))
            .then(ids => requestMembers(session, guildId, ids))
            .catch(() => {})
            .finally(() => {
                if (!cancelled) setLoading(false)
            })
        return () => {
            cancelled = true
        }
    }, [session, guildId, roleId])

    // Only the role's members, compared item by item: other users changing leave the list alone.
    const withRole = Object.keys(members ?? {}).filter(id =>
        members?.[id]?.roles.includes(roleId),
    )
    const nameOf = useNameOf(guildId)
    const names = useSessionStore(
        usersStore,
        useShallow(state =>
            withRole.map(id => {
                const user = state.users[id]
                return user && nameOf(user, members?.[id]?.nick)
            }),
        ),
    )
    const ids = withRole
        .flatMap((id, index) => {
            const name = names[index]
            return name === undefined ? [] : [{ id, name }]
        })
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(member => member.id)

    // member-ids answers at most a page of ids, so the rest of the count is a row of its own.
    const more = count == null ? 0 : count - ids.length
    if (ids.length === 0 && loading) return <MemberListLoading />
    return (
        <MemberPlaceholders>
            <FlashList
                data={ids}
                keyExtractor={id => id}
                onScroll={onScroll}
                scrollEventThrottle={16}
                contentContainerStyle={styles.listContent}
                renderItem={({ item: id, index }) => (
                    <MemberRow
                        userId={id}
                        guildId={guildId}
                        ownerId={guild?.ownerId}
                        start={index === 0}
                        end={index === ids.length - 1 && more <= 0}
                    />
                )}
                ListFooterComponent={
                    more > 0 ? (
                        <TableRow
                            label={t('members.more', { count: more })}
                            icon={<View style={styles.iconSpacer} />}
                            start={ids.length === 0}
                            end
                        />
                    ) : null
                }
            />
        </MemberPlaceholders>
    )
}

const styles = StyleSheet.create(theme => ({
    // RoleMembersActionSheet's header: dot and name in a row, 12 above, 4 below, 16 at the sides.
    header: {
        height: HEADER_HEIGHT,
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_4,
        paddingTop: theme.space.PX_12,
        paddingBottom: theme.space.PX_4,
        paddingHorizontal: theme.space.PX_16,
    },
    headerText: { flex: 1 },
    fill: { flex: 1 },
    listContent: { paddingHorizontal: theme.space.PX_16 },
    iconSpacer: { width: MEMBER_AVATAR_SIZE },
    dot: { width: 12, height: 12, borderRadius: 6 },
}))

/** Returns the role's member count (useGuildRoleMemberCounts), or undefined for @everyone and until it loads. */
function useRoleMemberCount(
    guildId: string,
    roleId: string,
): number | undefined {
    const session = useSession()
    const [counts, setCounts] = useState<Record<string, number>>()
    useEffect(() => {
        if (roleId === guildId) return
        let cancelled = false
        session.rest
            .get<Record<string, number>>(Endpoint.roleMemberCounts(guildId))
            .then(result => {
                if (!cancelled) setCounts(result)
            })
            .catch(() => {})
        return () => {
            cancelled = true
        }
    }, [session, guildId, roleId])
    return counts?.[roleId]
}
