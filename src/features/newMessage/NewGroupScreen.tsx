import { useNavigation } from '@react-navigation/native'
import { useRef, useState } from 'react'
import { View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import { MAX_GROUP_DM_PARTICIPANTS } from '../../core/discord/channelLimits'
import { useSession } from '../../core/react'
import { Avatar } from '../../design/components/avatars/Avatar'
import { TagListInput } from '../../design/components/inputs/TagListInput'
import { NavigatorHeader } from '../../design/components/layout/NavigatorHeader'
import { HeaderSubmit } from '../../design/components/layout/SettingsScaffold'
import { TableCheckboxRow } from '../../design/components/table/TableControlRows'
import { t } from '../../i18n'
import { createGroupDm, openDmChannel } from '../../stores/relationships'
import { useNameOf } from '../names/names'
import { showToast } from '../toasts'
import { FriendsList } from './FriendsList'
import { openCreatedChannel } from './openCreatedChannel'
import { useFriends } from './useFriends'
import type { User } from '../../stores/users'

const AVATAR_SIZE = 32

/** NewGroupDMScreen: creates a group DM with the picked friends, or opens the DM when only one is picked. */
export function NewGroupScreen() {
    const session = useSession()
    const navigation = useNavigation()
    const [query, setQuery] = useState('')
    const [selected, setSelected] = useState<User[]>([])
    const [creating, setCreating] = useState(false)
    const inFlight = useRef(false)
    const friends = useFriends(query)
    const nameOf = useNameOf(undefined)
    // The current user is a member too.
    const members = selected.length + 1

    const toggle = (user: User) => {
        const picked = selected.some(({ id }) => id === user.id)
        if (!picked && members >= MAX_GROUP_DM_PARTICIPANTS) {
            // showMaxGroupMembers.
            showToast({
                key: 'GROUP_DM_INVITE_FULL_MAIN',
                content: t('newMessage.full'),
                icon: 'XLargeIcon',
                iconColor: 'ICON_FEEDBACK_CRITICAL',
            })
            return
        }
        setSelected(
            picked
                ? selected.filter(({ id }) => id !== user.id)
                : [...selected, user],
        )
        setQuery('')
    }
    const create = async () => {
        const [first, ...others] = selected
        if (!first || inFlight.current) return
        inFlight.current = true
        setCreating(true)
        await openCreatedChannel(
            navigation,
            others.length === 0
                ? openDmChannel(session, first.id)
                : createGroupDm(
                      session,
                      selected.map(({ id }) => id),
                  ),
        )
        inFlight.current = false
        setCreating(false)
    }

    return (
        <View style={styles.container}>
            <NavigatorHeader
                title={t('newMessage.newGroup')}
                subtitle={t('newMessage.memberLimit', {
                    count: members,
                    max: MAX_GROUP_DM_PARTICIPANTS,
                })}
                onBack={() => navigation.goBack()}
                backLabel={t('common.back')}
                trailing={
                    <HeaderSubmit
                        label={t('newMessage.create')}
                        enabled={selected.length > 0}
                        submitting={creating}
                        onPress={() => void create()}
                    />
                }
            />
            <View style={styles.search}>
                <TagListInput
                    tags={selected.map(user => ({
                        id: user.id,
                        text: nameOf(user),
                    }))}
                    value={query}
                    placeholder={t('share.searchLabel')}
                    autoClearInputOnTagAdd={false}
                    onChangeText={setQuery}
                    onRemove={index =>
                        setSelected(selected.filter((_, at) => at !== index))
                    }
                />
            </View>
            <FriendsList
                friends={friends}
                query={query}
                renderFriend={(user, position) => (
                    <TableCheckboxRow
                        label={nameOf(user)}
                        subLabel={user.username}
                        subLabelLineClamp={1}
                        icon={<Avatar user={user} size={AVATAR_SIZE} />}
                        checked={selected.some(({ id }) => id === user.id)}
                        {...position}
                        onPress={() => toggle(user)}
                    />
                )}
            />
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    container: { flex: 1, backgroundColor: theme.colors.BACKGROUND_BASE_LOWER },
    search: {
        paddingHorizontal: theme.space.PX_16,
        paddingVertical: theme.space.PX_8,
    },
}))
