import { useNavigation } from '@react-navigation/native'
import { snowflakeTimestamp } from '../../../core/discord/snowflake'
import { useSessionStore } from '../../../core/react'
import { FormCheckbox } from '../../../design/components/Forms'
import { TableRowTrailingText } from '../../../design/components/table/TableRow'
import { usersStore } from '../../../stores/users'
import { formatTimestamp } from '../../chat/timestamp'
import { MemberRow } from '../../search/members/MemberRow'
import { MEMBER_EDIT_ROUTE } from './routes'
import { joinSourceLabel } from './search/joinMethods'
import { byAccount } from './search/SortSheet'
import type { SearchedMember } from '../../../stores/memberSearch'
import type { MemberEditParams } from './routes'

/** How long ago the date the list is sorted by was: the account's for the Joined Discord sorts. */
function sortedAgo(row: SearchedMember, userId: string, sort: number) {
    const ms = byAccount(sort)
        ? snowflakeTimestamp(userId)
        : Date.parse(row.member.joined_at)
    return formatTimestamp(ms / 1000, 'R') ?? ''
}

/**
 * GuildMemberSafetyMembers' row, as the channel's member row: username and how they joined, and how long ago. A tap
 * opens the member editor, or picks the member while picking. A long press starts picking.
 */
export function MemberListRow({
    guildId,
    ownerId,
    row,
    sort,
    selecting,
    selected,
    onToggle,
    start,
    end,
}: {
    guildId: string
    ownerId?: string
    row: SearchedMember
    sort: number
    selecting: boolean
    selected: boolean
    onToggle: (userId: string) => void
    start: boolean
    end: boolean
}) {
    const navigation = useNavigation()
    const userId = row.member.user?.id ?? ''
    const username = useSessionStore(
        usersStore,
        state => state.users[userId]?.username,
    )
    const joined =
        row.source_invite_code ?? joinSourceLabel(row.join_source_type)
    return (
        <MemberRow
            userId={userId}
            guildId={guildId}
            ownerId={ownerId}
            start={start}
            end={end}
            subLabel={`${username ?? ''} · ${joined}`}
            checked={selecting ? selected : undefined}
            trailing={
                selecting ? (
                    <FormCheckbox checked={selected} />
                ) : (
                    <TableRowTrailingText text={sortedAgo(row, userId, sort)} />
                )
            }
            onLongPress={() => onToggle(userId)}
            onPress={() =>
                selecting
                    ? onToggle(userId)
                    : navigation.navigate(MEMBER_EDIT_ROUTE, {
                          guildId,
                          userId,
                      } satisfies MemberEditParams)
            }
        />
    )
}
