import { useEffect, useState } from 'react'
import { toggled } from '../../../core/arrays'
import { logger } from '../../../core/log'
import { useSession, useSessionStore } from '../../../core/react'
import { Button } from '../../../design/components/buttons/Button'
import { FormCheckbox } from '../../../design/components/Forms'
import { SearchField } from '../../../design/components/inputs/SearchField'
import {
    ActionSheet,
    ActionSheetFooter,
    BottomSheetTitleHeader,
} from '../../../design/components/sheets/Sheet'
import { useCloseSheet } from '../../../design/components/sheets/sheetContext'
import { openActionSheet } from '../../../design/components/sheets/sheetStore'
import { TableRowGroup } from '../../../design/components/table/TableRowGroup'
import { t } from '../../../i18n'
import {
    MEMBER_SEARCH_LIMIT,
    membersStore,
    searchGuildMembers,
} from '../../../stores/members'
import { addRoleMembers } from '../../../stores/roleActions'
import { usersStore } from '../../../stores/users'
import { useNameOf } from '../../names/names'
import { MemberRow } from '../../search/members/MemberRow'
import { showToast } from '../../toasts'

const log = logger('ServerSettings')
const SHEET_KEY = 'role-add-members'
/** How long the query rests before the gateway is asked. */
const SEARCH_DEBOUNCE_MS = 300
/** Echoed by the answer. The members land in the store whoever asked. */
const SEARCH_NONCE = 'server-settings-role-members'

interface AddMembersProps {
    guildId: string
    roleId: string
    /** Called once the members are added. */
    onAdded: () => void
}

/**
 * GuildSettingsRoleMembers' add members sheet (role-add-members): a search over the server's members, whose
 * answers come through the gateway, and a button that adds the ones ticked.
 */
export function openAddMembers(props: AddMembersProps): void {
    openActionSheet(SHEET_KEY, <AddMembersSheet {...props} />, {
        stackingBehavior: 'stack',
    })
}

function AddMembersSheet({ guildId, roleId, onAdded }: AddMembersProps) {
    const session = useSession()
    const close = useCloseSheet()
    const [query, setQuery] = useState('')
    const [selected, setSelected] = useState<string[]>([])
    const [adding, setAdding] = useState(false)
    const members = useSessionStore(
        membersStore,
        state => state.members[guildId],
    )
    const users = useSessionStore(usersStore, state => state.users)

    useEffect(() => {
        const timer = setTimeout(
            () => searchGuildMembers(session, guildId, query, SEARCH_NONCE),
            SEARCH_DEBOUNCE_MS,
        )
        return () => clearTimeout(timer)
    }, [session, guildId, query])

    const nameOf = useNameOf(guildId)
    const needle = query.trim().toLowerCase()
    const matches = Object.entries(members ?? {})
        .flatMap(([id, member]) => {
            const user = users[id]
            if (!user || member.roles.includes(roleId)) return []
            const name = nameOf(user, member.nick)
            const found =
                name.toLowerCase().includes(needle) ||
                user.username.toLowerCase().includes(needle)
            return found ? [{ user, name }] : []
        })
        .sort((a, b) => a.name.localeCompare(b.name))
        .slice(0, MEMBER_SEARCH_LIMIT)

    const add = async () => {
        setAdding(true)
        try {
            await addRoleMembers(session, guildId, roleId, selected)
            onAdded()
            close()
        } catch (error) {
            log.warn('Could not add the members', error)
            showToast({
                key: 'server-settings-roles-error',
                variant: 'critical',
                content: t('serverSettings.saveError'),
            })
            setAdding(false)
        }
    }
    return (
        <ActionSheet
            scrollable
            startExpanded
            keyboardShouldPersistTaps="handled"
            header={
                <BottomSheetTitleHeader
                    title={t('serverSettings.roles.addMembers')}
                />
            }
            footer={
                <ActionSheetFooter>
                    <Button
                        text={t('common.done')}
                        disabled={selected.length === 0}
                        loading={adding}
                        grow
                        onPress={add}
                    />
                </ActionSheetFooter>
            }
        >
            <SearchField value={query} onChangeText={setQuery} />
            <TableRowGroup>
                {matches.map(({ user }) => {
                    const checked = selected.includes(user.id)
                    return (
                        <MemberRow
                            key={user.id}
                            userId={user.id}
                            guildId={guildId}
                            subLabel={user.username}
                            checked={checked}
                            trailing={<FormCheckbox checked={checked} />}
                            onPress={() =>
                                setSelected(ids => toggled(ids, user.id))
                            }
                        />
                    )
                })}
            </TableRowGroup>
        </ActionSheet>
    )
}
