import { useState } from 'react'
import { TextInput as NativeTextInput, View } from 'react-native'
import { StyleSheet } from 'react-native-unistyles'
import {
    MAX_EMOJI_NAME_LENGTH,
    MIN_EMOJI_NAME_LENGTH,
    sanitizeEmojiName,
} from '../../../core/discord/expressionLimits'
import { useSession, useSessionStore } from '../../../core/react'
import { Avatar } from '../../../design/components/avatars/Avatar'
import { Emoji } from '../../../design/components/Emoji'
import { Text } from '../../../design/components/Text'
import { TableRow } from '../../../design/components/table/TableRow'
import { renameEmoji } from '../../../stores/expressionAdmin'
import { membersStore } from '../../../stores/members'
import { useFriendNickOf } from '../../names/friendNicknames'
import { runExpressionAction } from './actions'
import { emojiMenuItems } from './emojiMenu'
import { MoreMenuButton } from './MoreMenuButton'
import type { EmojiWithUser, Uploader } from '../../../stores/expressionAdmin'

const IMAGE_SIZE = 30
const AVATAR_SIZE = 24

/**
 * EmojiRow: the emoji, its name and who uploaded it. A tap renames it in place, the overflow button opens its
 * menu. Disabled when the user can't change it.
 */
export function EmojiRow({
    guildId,
    emoji,
    disabled,
    start,
    end,
}: {
    guildId: string
    emoji: EmojiWithUser
    disabled: boolean
    start: boolean
    end: boolean
}) {
    const session = useSession()
    const [editing, setEditing] = useState(false)
    const [name, setName] = useState(emoji.name)
    const items = emojiMenuItems(session, guildId, emoji, () =>
        setEditing(true),
    )
    // handleNameBlur
    const finish = () => {
        setEditing(false)
        const next =
            name.length >= MIN_EMOJI_NAME_LENGTH
                ? sanitizeEmojiName(name)
                : emoji.name
        setName(next)
        if (next !== emoji.name)
            void runExpressionAction(
                renameEmoji(session, guildId, emoji.id, next),
            )
    }
    return (
        <TableRow
            icon={
                <Emoji
                    emoji={{ id: emoji.id, animated: emoji.animated }}
                    size={IMAGE_SIZE}
                />
            }
            label={
                editing ? (
                    <NativeTextInput
                        autoFocus
                        autoCorrect={false}
                        autoCapitalize="none"
                        returnKeyType="done"
                        maxLength={MAX_EMOJI_NAME_LENGTH}
                        value={name}
                        onChangeText={setName}
                        onBlur={finish}
                        style={styles.input}
                    />
                ) : (
                    <EmojiName name={name} />
                )
            }
            trailing={
                <View style={styles.trailing}>
                    {emoji.user && (
                        <UploaderName guildId={guildId} user={emoji.user} />
                    )}
                    {emoji.user && (
                        <Avatar user={emoji.user} size={AVATAR_SIZE} />
                    )}
                    {!disabled && (
                        <MoreMenuButton
                            title={`:${emoji.name}:`}
                            items={items}
                        />
                    )}
                </View>
            }
            disabled={disabled}
            onPress={() => setEditing(true)}
            start={start}
            end={end}
        />
    )
}

/** The name between muted colons. */
function EmojiName({ name }: { name: string }) {
    return (
        <Text variant="body-md/medium" color="TEXT_MUTED" lineClamp={1}>
            :
            <Text variant="body-md/medium" color="MOBILE_TEXT_HEADING_PRIMARY">
                {name}
            </Text>
            :
        </Text>
    )
}

/** The uploader's nickname here, then their friend nickname, if any, over their username. */
function UploaderName({ guildId, user }: { guildId: string; user: Uploader }) {
    const memberNick = useSessionStore(
        membersStore,
        state => state.members[guildId]?.[user.id]?.nick,
    )
    const friendNick = useFriendNickOf(guildId)(user.id)
    const nick = memberNick ?? friendNick
    return (
        <View style={styles.names}>
            {nick && (
                <Text variant="body-xs/medium" color="TEXT_MUTED" lineClamp={1}>
                    {nick}
                </Text>
            )}
            <Text variant="body-xs/medium" color="TEXT_MUTED" lineClamp={1}>
                {user.username}
            </Text>
        </View>
    )
}

const styles = StyleSheet.create(theme => ({
    input: {
        ...theme.text['body-md/medium'],
        lineHeight: undefined,
        padding: 0,
        color: theme.colors.MOBILE_TEXT_HEADING_PRIMARY,
    },
    trailing: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space.PX_8,
    },
    names: { maxWidth: 150, flexShrink: 1, alignItems: 'flex-end' },
}))
